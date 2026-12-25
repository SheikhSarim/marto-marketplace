import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  CLIENT_STORAGE_KEYS,
  safeGetStorage,
  safeRemoveStorage,
  safeSetStorage,
} from "@/lib/storage";
import { extractShopImages, resolveAssetUrl } from "@/lib/utils";
import {
  ApiResponse,
  CartShopGroup,
  CartStatePayload,
  CartValidation,
  CartValidationIssue,
  GuestCartItemRecord,
  GuestCartStoragePayload,
  HybridCartItem,
  Product,
  SyncCartDto,
} from "@/types";

function getProductPrimaryImage(product: Product): string | null {
  if (
    Array.isArray(product.productImages) &&
    product.productImages.length > 0
  ) {
    const valid = product.productImages.filter((img) =>
      Boolean(img?.url?.trim()),
    );
    if (valid.length > 0) {
      const sorted = [...valid].sort((a, b) => {
        const primaryDiff =
          Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary));
        if (primaryDiff !== 0) return primaryDiff;
        return (a.sort_order ?? 0) - (b.sort_order ?? 0);
      });
      const url = sorted[0]?.url;
      return url ? (resolveAssetUrl(url) ?? url) : null;
    }
  }
  const first = product.images?.[0];
  return first ? (resolveAssetUrl(first) ?? first) : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toNullableFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toOptionalPositiveNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

export function generateSyncId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function deduplicateGuestItems(
  rawItems: GuestCartItemRecord[],
): GuestCartItemRecord[] {
  const map = new Map<string, number>();
  for (const item of rawItems) {
    const productId =
      typeof item.productId === "string" ? item.productId.trim() : "";
    const quantity = Math.floor(Number(item.quantity));
    if (!productId || !Number.isFinite(quantity) || quantity <= 0) continue;
    map.set(productId, (map.get(productId) || 0) + quantity);
  }
  return Array.from(map.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export function computeGuestPayloadHash(items: GuestCartItemRecord[]): string {
  const sorted = [...deduplicateGuestItems(items)].sort((a, b) =>
    a.productId.localeCompare(b.productId),
  );
  return JSON.stringify(sorted);
}

/**
 * Reads guest cart strictly as `{ items: [{ productId, quantity }] }`.
 * Migrates legacy v1 records that stored full product objects and strips
 * non-authoritative price/metadata fields immediately.
 */
export function readGuestCartStorage(): GuestCartItemRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetStorage<unknown>(CLIENT_STORAGE_KEYS.GUEST_CART, null);
  if (!raw || typeof raw !== "object") return [];

  const rec = asRecord(raw);
  const rawList = Array.isArray(rec.items) ? rec.items : [];
  if (rawList.length === 0) return [];

  let needsMigrationRewrite = false;
  const extracted: GuestCartItemRecord[] = [];

  for (const entry of rawList) {
    if (!entry || typeof entry !== "object") {
      needsMigrationRewrite = true;
      continue;
    }
    const item = asRecord(entry);
    const productObj = asRecord(item.product);
    const directId =
      (typeof item.productId === "string" && item.productId.trim()) ||
      (typeof item.product_id === "string" && item.product_id.trim()) ||
      "";
    const legacyId =
      typeof productObj.id === "string" ? productObj.id.trim() : "";
    const productId = directId || legacyId;
    const qty = Math.floor(Number(item.quantity ?? 1));

    if (!directId || Object.keys(item).length > 2) {
      needsMigrationRewrite = true;
    }

    if (productId && Number.isFinite(qty) && qty > 0) {
      extracted.push({ productId, quantity: qty });
    }
  }

  const deduped = deduplicateGuestItems(extracted);
  if (needsMigrationRewrite || deduped.length !== rawList.length) {
    writeGuestCartStorage(deduped);
  }
  return deduped;
}

export function writeGuestCartStorage(items: GuestCartItemRecord[]): void {
  const deduped = deduplicateGuestItems(items);
  if (deduped.length === 0) {
    safeRemoveStorage(CLIENT_STORAGE_KEYS.GUEST_CART);
    return;
  }
  const payload: GuestCartStoragePayload = { items: deduped };
  safeSetStorage(CLIENT_STORAGE_KEYS.GUEST_CART, payload);
}

export function clearGuestCartStorage(): void {
  safeRemoveStorage(CLIENT_STORAGE_KEYS.GUEST_CART);
}

export interface PendingSyncAttempt {
  syncId: string;
  payloadHash: string;
}

export function readPendingSyncAttempt(): PendingSyncAttempt | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(
      CLIENT_STORAGE_KEYS.GUEST_CART_SYNC_SESSION,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSyncAttempt>;
    if (
      typeof parsed.syncId === "string" &&
      parsed.syncId.trim() &&
      typeof parsed.payloadHash === "string"
    ) {
      return { syncId: parsed.syncId.trim(), payloadHash: parsed.payloadHash };
    }
    return null;
  } catch {
    return null;
  }
}

export function writePendingSyncAttempt(attempt: PendingSyncAttempt): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      CLIENT_STORAGE_KEYS.GUEST_CART_SYNC_SESSION,
      JSON.stringify(attempt),
    );
  } catch {
    // Ignore sessionStorage errors
  }
}

export function clearPendingSyncAttempt(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(
      CLIENT_STORAGE_KEYS.GUEST_CART_SYNC_SESSION,
    );
  } catch {
    // Ignore sessionStorage errors
  }
}

function normalizeIssue(
  raw: unknown,
  context?: { itemId?: string; productId?: string; shopId?: string },
): CartValidationIssue | null {
  if (typeof raw === "string" && raw.trim()) {
    return {
      message: raw.trim(),
      itemId: context?.itemId,
      productId: context?.productId,
      shopId: context?.shopId,
      severity: "ERROR",
    };
  }
  if (!raw || typeof raw !== "object") return null;
  const rec = asRecord(raw);
  const message =
    (typeof rec.message === "string" && rec.message.trim()) ||
    (typeof rec.reason === "string" && rec.reason.trim()) ||
    (typeof rec.detail === "string" && rec.detail.trim()) ||
    "";
  if (!message) return null;

  return {
    code: typeof rec.code === "string" ? rec.code : undefined,
    message,
    productId:
      typeof rec.productId === "string"
        ? rec.productId
        : typeof rec.product_id === "string"
          ? rec.product_id
          : context?.productId,
    itemId:
      typeof rec.itemId === "string"
        ? rec.itemId
        : typeof rec.item_id === "string"
          ? rec.item_id
          : context?.itemId,
    shopId:
      typeof rec.shopId === "string"
        ? rec.shopId
        : typeof rec.shop_id === "string"
          ? rec.shop_id
          : context?.shopId,
    field: typeof rec.field === "string" ? rec.field : undefined,
    severity: typeof rec.severity === "string" ? rec.severity : "ERROR",
  };
}

function extractProductImageUrl(
  productObj: Record<string, unknown>,
  itemObj: Record<string, unknown>,
): string | null {
  const direct =
    (typeof itemObj.productImage === "string" && itemObj.productImage.trim()) ||
    (typeof itemObj.product_image === "string" &&
      itemObj.product_image.trim()) ||
    (typeof itemObj.image === "string" && itemObj.image.trim()) ||
    (typeof itemObj.image_url === "string" && itemObj.image_url.trim()) ||
    (typeof productObj.image === "string" && productObj.image.trim()) ||
    (typeof productObj.image_url === "string" && productObj.image_url.trim()) ||
    "";
  if (direct) return resolveAssetUrl(direct) ?? direct;

  const images = Array.isArray(productObj.images)
    ? productObj.images
    : Array.isArray(productObj.product_images)
      ? productObj.product_images
      : Array.isArray(itemObj.images)
        ? itemObj.images
        : [];

  if (images.length === 0) return null;
  if (typeof images[0] === "string") {
    const first = images.find((u) => typeof u === "string" && u.trim());
    return typeof first === "string" ? (resolveAssetUrl(first) ?? first) : null;
  }

  const sorted = [...images]
    .map((entry, idx) => {
      const r = asRecord(entry);
      const url =
        (typeof r.image_url === "string" && r.image_url.trim()) ||
        (typeof r.url === "string" && r.url.trim()) ||
        (typeof r.secure_url === "string" && r.secure_url.trim()) ||
        "";
      return {
        url,
        isPrimary: Boolean(r.is_primary ?? r.isPrimary),
        sortOrder: typeof r.sort_order === "number" ? r.sort_order : idx,
      };
    })
    .filter((i) => Boolean(i.url))
    .sort((a, b) => {
      const diff = Number(b.isPrimary) - Number(a.isPrimary);
      return diff !== 0 ? diff : a.sortOrder - b.sortOrder;
    });

  const best = sorted[0]?.url;
  return best ? (resolveAssetUrl(best) ?? best) : null;
}

export function groupItemsByShop(items: HybridCartItem[]): CartShopGroup[] {
  const map = new Map<string, CartShopGroup>();
  for (const item of items) {
    const key = item.shopId || "unknown-shop";
    const itemAmount = typeof item.lineTotal === "number" ? item.lineTotal : 0;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
      existing.subtotal += itemAmount;
    } else {
      map.set(key, {
        shopId: item.shopId,
        shopName: item.shopName || "Marto Merchant",
        shopLogo: item.shopLogo ?? null,
        shopCity: item.shopCity,
        sellerId: item.sellerId,
        items: [item],
        subtotal: itemAmount,
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Normalizes a single `CartItemResponseDto`:
 * {
 *   id: string;
 *   quantity: number;
 *   product: Record<string, unknown>;
 *   effectivePrice: number | null;
 *   lineTotal: number | null;
 *   validation: { isValid: boolean; issues: string[] };
 * }
 */
function normalizeCartItem(raw: unknown): HybridCartItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = asRecord(raw);
  const productObj = asRecord(item.product);
  const shopObj = asRecord(item.shop || productObj.shop);
  const sellerObj = asRecord(
    item.seller || productObj.seller || shopObj.seller,
  );
  const validationObj = asRecord(item.validation);

  const productId = String(
    item.productId || item.product_id || productObj.id || "",
  ).trim();
  const id = String(item.id || item.itemId || item.item_id || productId).trim();
  if (!id && !productId) return null;

  const quantity = Math.max(1, Math.floor(toFiniteNumber(item.quantity, 1)));

  // Preserve `null` when backend explicitly sends `effectivePrice: null` or `lineTotal: null`
  const hasExplicitEffectivePrice =
    Object.prototype.hasOwnProperty.call(item, "effectivePrice") ||
    Object.prototype.hasOwnProperty.call(item, "effective_price");
  const effectivePrice: number | null = hasExplicitEffectivePrice
    ? toNullableFiniteNumber(item.effectivePrice ?? item.effective_price)
    : toNullableFiniteNumber(
        item.unitPrice ??
          item.unit_price ??
          productObj.final_price ??
          productObj.finalPrice ??
          productObj.price ??
          item.price,
      );

  const hasExplicitLineTotal =
    Object.prototype.hasOwnProperty.call(item, "lineTotal") ||
    Object.prototype.hasOwnProperty.call(item, "line_total");
  const lineTotal: number | null = hasExplicitLineTotal
    ? toNullableFiniteNumber(item.lineTotal ?? item.line_total)
    : effectivePrice !== null
      ? effectivePrice * quantity
      : null;

  const originalPrice = toOptionalPositiveNumber(
    item.originalPrice ?? item.original_price ?? productObj.price ?? item.price,
  );

  const stockRaw =
    item.stock ??
    item.stockQuantity ??
    item.stock_quantity ??
    productObj.stock_quantity ??
    productObj.stock;
  const stock =
    stockRaw !== undefined &&
    stockRaw !== null &&
    Number.isFinite(Number(stockRaw))
      ? Number(stockRaw)
      : null;

  const { logoUrl: shopLogo } = extractShopImages(shopObj);
  const shopId = String(
    item.shopId ||
      item.shop_id ||
      shopObj.id ||
      productObj.shop_id ||
      productObj.shopId ||
      "unknown-shop",
  ).trim();
  const shopName =
    (typeof item.shopName === "string" && item.shopName.trim()) ||
    (typeof item.shop_name === "string" && item.shop_name.trim()) ||
    (typeof shopObj.name === "string" && shopObj.name.trim()) ||
    "Marto Merchant";
  const shopCity =
    (typeof item.shopCity === "string" && item.shopCity.trim()) ||
    (typeof item.shop_city === "string" && item.shop_city.trim()) ||
    (typeof shopObj.city === "string" && shopObj.city.trim()) ||
    undefined;
  const shopStatus =
    (typeof shopObj.status === "string" && shopObj.status.trim()) || undefined;
  const sellerId =
    (typeof item.sellerId === "string" && item.sellerId.trim()) ||
    (typeof item.seller_id === "string" && item.seller_id.trim()) ||
    (typeof sellerObj.id === "string" && sellerObj.id.trim()) ||
    (typeof shopObj.seller_id === "string" && shopObj.seller_id.trim()) ||
    undefined;

  const issueContext = {
    itemId: id,
    productId: productId || id,
    shopId,
  };

  // Match OpenAPI CartItemValidationResponseDto (`item.validation.issues` & `item.validation.isValid`)
  const rawIssues = Array.isArray(validationObj.issues)
    ? validationObj.issues
    : Array.isArray(item.issues)
      ? item.issues
      : Array.isArray(item.validationIssues)
        ? item.validationIssues
        : [];
  const issues = rawIssues
    .map((issue) => normalizeIssue(issue, issueContext))
    .filter((x): x is CartValidationIssue => Boolean(x));

  const isValid =
    typeof validationObj.isValid === "boolean"
      ? validationObj.isValid
      : typeof validationObj.is_valid === "boolean"
        ? validationObj.is_valid
        : issues.length === 0;

  if (!isValid && issues.length === 0) {
    issues.push({
      code: "ITEM_INVALID",
      message:
        "This item is currently ineligible for checkout. Please remove or update it.",
      ...issueContext,
      severity: "ERROR",
    });
  }

  const availabilityRaw = item.availability ?? productObj.availability;
  const availability =
    typeof availabilityRaw === "string" && availabilityRaw.trim()
      ? availabilityRaw.trim().toUpperCase()
      : stock !== null
        ? stock > 0
          ? "IN_STOCK"
          : "OUT_OF_STOCK"
        : undefined;

  const isAvailable =
    typeof item.isAvailable === "boolean"
      ? item.isAvailable
      : typeof item.is_available === "boolean"
        ? item.is_available
        : isValid &&
          availability !== "OUT_OF_STOCK" &&
          (stock === null || stock > 0);

  const productName =
    (typeof item.productName === "string" && item.productName.trim()) ||
    (typeof item.product_name === "string" && item.product_name.trim()) ||
    (typeof productObj.name === "string" && productObj.name.trim()) ||
    (typeof item.name === "string" && item.name.trim()) ||
    "Product";

  const productSlug =
    (typeof item.productSlug === "string" && item.productSlug.trim()) ||
    (typeof productObj.slug === "string" && productObj.slug.trim()) ||
    undefined;

  return {
    id,
    productId: productId || id,
    quantity,
    productName,
    productSlug,
    productImage: extractProductImageUrl(productObj, item),
    effectivePrice,
    originalPrice:
      originalPrice !== undefined &&
      effectivePrice !== null &&
      originalPrice > effectivePrice
        ? originalPrice
        : undefined,
    lineTotal,
    stock,
    availability,
    isAvailable,
    isValid,
    shopId,
    shopName,
    shopCity,
    shopLogo,
    shopStatus,
    sellerId,
    isPrepaidOnly: Boolean(
      item.isPrepaidOnly ??
      item.is_prepaid_only ??
      productObj.is_prepaid_only ??
      productObj.isPrepaidOnly ??
      productObj.prepaidFlag,
    ),
    issues,
  };
}

/**
 * Normalizes `CartResponseDto`:
 * {
 *   id: string;
 *   status: string;
 *   items: CartItemResponseDto[];
 * }
 */
export function normalizeCartResponse(raw: unknown): CartStatePayload {
  const outer = asRecord(raw);
  const dataNode = asRecord(
    outer.data && typeof outer.data === "object" ? outer.data : outer,
  );
  const cartNode = asRecord(
    dataNode.cart && typeof dataNode.cart === "object"
      ? dataNode.cart
      : dataNode,
  );

  const rawItems = Array.isArray(cartNode.items)
    ? cartNode.items
    : Array.isArray(dataNode.items)
      ? dataNode.items
      : Array.isArray(outer.items)
        ? outer.items
        : Array.isArray(outer.data)
          ? outer.data
          : [];

  const items = rawItems
    .map(normalizeCartItem)
    .filter((item): item is HybridCartItem => Boolean(item));

  // Optional top-level validation issues if ever returned alongside item-level validation
  const validationObj = asRecord(
    cartNode.validation ?? dataNode.validation ?? outer.validation,
  );
  const rawGlobalIssues = Array.isArray(validationObj.issues)
    ? validationObj.issues
    : Array.isArray(cartNode.issues)
      ? cartNode.issues
      : [];

  const globalIssues = rawGlobalIssues
    .map((issue) => normalizeIssue(issue))
    .filter((x): x is CartValidationIssue => Boolean(x));

  const itemIssues = items.flatMap((i) => i.issues);
  const seenIssueKeys = new Set<string>();
  const combinedIssues: CartValidationIssue[] = [];
  for (const issue of [...globalIssues, ...itemIssues]) {
    const key = `${issue.code || ""}|${issue.itemId || ""}|${issue.productId || ""}|${issue.message}`;
    if (!seenIssueKeys.has(key)) {
      seenIssueKeys.add(key);
      combinedIssues.push(issue);
    }
  }

  const computedSubtotal = items.reduce(
    (sum, item) =>
      sum + (typeof item.lineTotal === "number" ? item.lineTotal : 0),
    0,
  );
  const subtotalRaw =
    cartNode.subtotal ??
    dataNode.subtotal ??
    outer.subtotal ??
    cartNode.subTotal;
  const subtotal =
    subtotalRaw !== undefined && subtotalRaw !== null
      ? Math.max(0, toFiniteNumber(subtotalRaw, computedSubtotal))
      : computedSubtotal;

  const computedCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const countRaw =
    cartNode.itemsCount ??
    cartNode.itemCount ??
    cartNode.totalItems ??
    cartNode.total_items;
  const itemsCount =
    countRaw !== undefined && countRaw !== null
      ? Math.max(0, Math.floor(toFiniteNumber(countRaw, computedCount)))
      : computedCount;

  const allItemsValid = items.every((i) => i.isValid);
  const isValid =
    typeof validationObj.isValid === "boolean"
      ? validationObj.isValid && allItemsValid
      : typeof validationObj.is_valid === "boolean"
        ? validationObj.is_valid && allItemsValid
        : allItemsValid && combinedIssues.length === 0;

  const validation: CartValidation = {
    isValid,
    issues: combinedIssues,
  };

  return {
    id:
      typeof cartNode.id === "string" && cartNode.id.trim()
        ? cartNode.id.trim()
        : undefined,
    status:
      typeof cartNode.status === "string" && cartNode.status.trim()
        ? cartNode.status.trim()
        : undefined,
    items,
    shopGroups: groupItemsByShop(items),
    subtotal,
    itemsCount,
    validation,
    currency:
      (typeof cartNode.currency === "string" && cartNode.currency.trim()) ||
      (typeof dataNode.currency === "string" && dataNode.currency.trim()) ||
      "PKR",
    updatedAt:
      typeof cartNode.updatedAt === "string"
        ? cartNode.updatedAt
        : typeof cartNode.updated_at === "string"
          ? cartNode.updated_at
          : undefined,
  };
}

export function buildGuestCartState(
  records: GuestCartItemRecord[],
  productMap: Map<string, Product>,
  failedProductIds: Set<string>,
): CartStatePayload {
  const issues: CartValidationIssue[] = [];
  const items: HybridCartItem[] = [];

  for (const record of records) {
    const product = productMap.get(record.productId);
    if (!product || failedProductIds.has(record.productId)) {
      const issue: CartValidationIssue = {
        code: "PRODUCT_UNAVAILABLE",
        message:
          "A saved item is no longer available and must be removed before checkout.",
        productId: record.productId,
        itemId: record.productId,
        severity: "ERROR",
      };
      issues.push(issue);
      items.push({
        id: record.productId,
        productId: record.productId,
        quantity: record.quantity,
        productName: "Unavailable Product",
        productImage: null,
        effectivePrice: null,
        lineTotal: null,
        stock: 0,
        availability: "OUT_OF_STOCK",
        isAvailable: false,
        isValid: false,
        shopId: "unavailable",
        shopName: "Unavailable Merchant",
        issues: [issue],
      });
      continue;
    }

    const itemIssues: CartValidationIssue[] = [];
    const isInactive = product.status !== "ACTIVE";
    const isOutOfStock =
      product.availability === "OUT_OF_STOCK" || product.stock <= 0;

    if (isInactive) {
      const issue: CartValidationIssue = {
        code: "PRODUCT_INACTIVE",
        message: `"${product.name}" is currently unavailable.`,
        productId: product.id,
        itemId: product.id,
        shopId: product.shopId,
        severity: "ERROR",
      };
      itemIssues.push(issue);
      issues.push(issue);
    } else if (isOutOfStock) {
      const issue: CartValidationIssue = {
        code: "OUT_OF_STOCK",
        message: `"${product.name}" is out of stock.`,
        productId: product.id,
        itemId: product.id,
        shopId: product.shopId,
        severity: "ERROR",
      };
      itemIssues.push(issue);
      issues.push(issue);
    } else if (record.quantity > product.stock) {
      const issue: CartValidationIssue = {
        code: "INSUFFICIENT_STOCK",
        message: `Only ${product.stock} unit(s) of "${product.name}" available in stock.`,
        productId: product.id,
        itemId: product.id,
        shopId: product.shopId,
        severity: "ERROR",
      };
      itemIssues.push(issue);
      issues.push(issue);
    }

    const effectivePrice = Math.max(
      0,
      Number(product.finalPrice ?? product.price ?? 0),
    );
    const originalPrice =
      product.price > effectivePrice ? product.price : undefined;
    const lineTotal = effectivePrice * record.quantity;
    const primaryImage = getProductPrimaryImage(product);

    items.push({
      id: product.id,
      productId: product.id,
      quantity: record.quantity,
      productName: product.name,
      productSlug: product.slug,
      productImage: primaryImage,
      effectivePrice,
      originalPrice,
      lineTotal,
      stock: product.stock,
      availability: product.availability,
      isAvailable: !isInactive && !isOutOfStock,
      isValid: itemIssues.length === 0,
      shopId: product.shopId || "unknown-shop",
      shopName: product.shopName || "Marto Merchant",
      shopCity: product.shopCity,
      shopLogo: product.shopLogo ?? null,
      shopStatus: product.shopStatus,
      sellerId: product.sellerId,
      isPrepaidOnly: Boolean(product.is_prepaid_only),
      product,
      issues: itemIssues,
    });
  }

  return {
    items,
    shopGroups: groupItemsByShop(items),
    subtotal: items.reduce(
      (sum, i) => sum + (typeof i.lineTotal === "number" ? i.lineTotal : 0),
      0,
    ),
    itemsCount: items.reduce((sum, i) => sum + i.quantity, 0),
    validation: {
      isValid: issues.length === 0,
      issues,
    },
    currency: "PKR",
  };
}

export function createEmptyCartState(): CartStatePayload {
  return {
    items: [],
    shopGroups: [],
    subtotal: 0,
    itemsCount: 0,
    validation: { isValid: true, issues: [] },
    currency: "PKR",
  };
}

function wrapCartResponse(
  raw: unknown,
  fallbackMessage: string,
): ApiResponse<CartStatePayload> {
  const rec = asRecord(raw);
  return {
    success: typeof rec.success === "boolean" ? rec.success : true,
    statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
    message:
      typeof rec.message === "string" && rec.message.trim()
        ? rec.message.trim()
        : fallbackMessage,
    data: normalizeCartResponse(raw),
    timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
  };
}

export const cartService = {
  async getCart(): Promise<ApiResponse<CartStatePayload>> {
    const res = await apiClient.get<unknown>(ENDPOINTS.CART_GET.path);
    return wrapCartResponse(res, "Cart retrieved successfully.");
  },

  async addItem(
    productId: string,
    quantity = 1,
  ): Promise<ApiResponse<CartStatePayload>> {
    const res = await apiClient.post<unknown>(ENDPOINTS.CART_ADD_ITEM.path, {
      productId,
      quantity,
    });
    return wrapCartResponse(res, "Item added to cart.");
  },

  async updateItem(
    itemId: string,
    quantity: number,
  ): Promise<ApiResponse<CartStatePayload>> {
    const res = await apiClient.patch<unknown>(
      `/cart/items/${encodeURIComponent(itemId)}`,
      { quantity },
    );
    return wrapCartResponse(res, "Cart item updated.");
  },

  async removeItem(itemId: string): Promise<ApiResponse<CartStatePayload>> {
    const res = await apiClient.delete<unknown>(
      `/cart/items/${encodeURIComponent(itemId)}`,
    );
    return wrapCartResponse(res, "Item removed from cart.");
  },

  async clearCart(): Promise<ApiResponse<CartStatePayload>> {
    const res = await apiClient.delete<unknown>(ENDPOINTS.CART_CLEAR.path);
    return wrapCartResponse(res, "Cart cleared.");
  },

  async syncGuestCart(
    dto: SyncCartDto,
  ): Promise<ApiResponse<CartStatePayload>> {
    const res = await apiClient.post<unknown>(ENDPOINTS.CART_SYNC.path, dto);
    return wrapCartResponse(res, "Guest cart synchronized successfully.");
  },
};
