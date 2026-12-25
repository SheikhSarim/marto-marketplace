import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";
import {
  ApiResponse,
  CartValidationIssue,
  CheckoutCustomerInfo,
  CheckoutDeliveryAddress,
  CheckoutPaymentInfo,
  CheckoutPreviewDto,
  CheckoutPreviewItem,
  CheckoutPreviewResponse,
  CheckoutPreviewShopShipping,
  CheckoutShippingInfo,
  CheckoutSummaryInfo,
} from "@/types";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeIssue(raw: unknown): CartValidationIssue | null {
  if (typeof raw === "string" && raw.trim()) {
    return { message: raw.trim(), severity: "ERROR" };
  }
  if (!raw || typeof raw !== "object") return null;
  const rec = asRecord(raw);
  const message =
    (typeof rec.message === "string" && rec.message.trim()) ||
    (typeof rec.reason === "string" && rec.reason.trim()) ||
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
          : undefined,
    itemId:
      typeof rec.itemId === "string"
        ? rec.itemId
        : typeof rec.item_id === "string"
          ? rec.item_id
          : undefined,
    shopId:
      typeof rec.shopId === "string"
        ? rec.shopId
        : typeof rec.shop_id === "string"
          ? rec.shop_id
          : undefined,
    field: typeof rec.field === "string" ? rec.field : undefined,
    severity: typeof rec.severity === "string" ? rec.severity : "ERROR",
  };
}

function normalizeDeliveryAddress(
  raw: unknown,
): CheckoutDeliveryAddress | null {
  if (!raw || typeof raw !== "object") return null;
  const r = asRecord(raw);
  const id = String(r.id || "").trim();
  if (!id) return null;
  return {
    id,
    fullName: String(r.fullName ?? r.full_name ?? "").trim(),
    phone: String(r.phone ?? "").trim(),
    addressLine: String(r.addressLine ?? r.address_line ?? "").trim(),
    city: String(r.city ?? "").trim(),
    postalCode:
      typeof r.postalCode === "string"
        ? r.postalCode
        : typeof r.postal_code === "string"
          ? r.postal_code
          : null,
  };
}

function normalizeShopShippingList(
  rawList: unknown,
): CheckoutPreviewShopShipping[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) => {
      const r = asRecord(entry);
      return {
        shopId: String(r.shopId ?? r.shop_id ?? "").trim(),
        shopName: String(r.shopName ?? r.shop_name ?? "Merchant").trim(),
        originCity: String(
          r.originCity ?? r.origin_city ?? r.shopCity ?? "",
        ).trim(),
        deliveryFee: toFiniteNumber(
          r.deliveryFee ?? r.delivery_fee ?? r.shippingCharge ?? 0,
          0,
        ),
      };
    });
}

function normalizeShipping(raw: unknown): CheckoutShippingInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const r = asRecord(raw);
  const shops = normalizeShopShippingList(r.shops);
  const computedTotal = shops.reduce((sum, s) => sum + s.deliveryFee, 0);
  return {
    companyId: String(r.companyId ?? r.company_id ?? "").trim(),
    companyName: String(r.companyName ?? r.company_name ?? "").trim(),
    shops,
    totalDeliveryFee: toFiniteNumber(
      r.totalDeliveryFee ?? r.total_delivery_fee ?? computedTotal,
      computedTotal,
    ),
  };
}

function normalizePayment(raw: unknown): CheckoutPaymentInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const r = asRecord(raw);
  const method = String(r.method ?? "").trim();
  if (!method) return null;
  return {
    method,
    status: String(r.status ?? "PENDING").trim(),
    mode: r.mode === "DEMO" ? "DEMO" : null,
  };
}

function normalizePreviewItems(rawList: unknown): CheckoutPreviewItem[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) => {
      const r = asRecord(entry);
      const quantity = Math.max(1, Math.floor(toFiniteNumber(r.quantity, 1)));
      const unitPrice = toFiniteNumber(r.unitPrice ?? r.unit_price ?? 0, 0);
      return {
        cartItemId: String(r.cartItemId ?? r.cart_item_id ?? r.id ?? "").trim(),
        productId: String(r.productId ?? r.product_id ?? "").trim(),
        productName: String(
          r.productName ?? r.product_name ?? "Product",
        ).trim(),
        shopId: String(r.shopId ?? r.shop_id ?? "").trim(),
        shopName: String(r.shopName ?? r.shop_name ?? "Merchant").trim(),
        quantity,
        unitPrice,
        lineTotal: toFiniteNumber(
          r.lineTotal ?? r.line_total ?? unitPrice * quantity,
          0,
        ),
      };
    });
}

function normalizeCustomer(raw: unknown): CheckoutCustomerInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const r = asRecord(raw);
  const customerId = String(r.customerId ?? r.customer_id ?? "").trim();
  const userId = String(r.userId ?? r.user_id ?? "").trim();
  if (!customerId && !userId) return null;
  return { customerId, userId };
}

/**
 * Strictly aligns with OpenAPI `CheckoutPreviewResponseDto`:
 * {
 *   message, currency, customer, deliveryAddress, shipping, payment, items, summary, orderCreated
 * }
 */
export function normalizeCheckoutPreviewResponse(
  raw: unknown,
): CheckoutPreviewResponse {
  const outer = asRecord(raw);
  const dataNode = asRecord(
    outer.data && typeof outer.data === "object" ? outer.data : outer,
  );

  const summaryNode = asRecord(dataNode.summary);
  const shipping = normalizeShipping(dataNode.shipping);
  const deliveryAddress = normalizeDeliveryAddress(
    dataNode.deliveryAddress ?? dataNode.delivery_address,
  );
  const payment = normalizePayment(dataNode.payment);
  const customer = normalizeCustomer(dataNode.customer);
  const items = normalizePreviewItems(dataNode.items);

  const subtotal = toFiniteNumber(summaryNode.subtotal ?? dataNode.subtotal, 0);
  const deliveryFee = toFiniteNumber(
    summaryNode.deliveryFee ??
      summaryNode.delivery_fee ??
      shipping?.totalDeliveryFee ??
      dataNode.deliveryFee,
    0,
  );
  const platformFee = toFiniteNumber(
    summaryNode.platformFee ?? summaryNode.platform_fee ?? dataNode.platformFee,
    0,
  );
  const total = toFiniteNumber(
    summaryNode.total ?? dataNode.total,
    subtotal + deliveryFee + platformFee,
  );

  const summary: CheckoutSummaryInfo = {
    subtotal,
    deliveryFee,
    platformFee,
    total,
  };

  const rawIssues = Array.isArray(dataNode.issues) ? dataNode.issues : [];
  const issues = rawIssues
    .map(normalizeIssue)
    .filter((i): i is CartValidationIssue => Boolean(i));

  const shopBreakdown = shipping?.shops ?? [];

  return {
    message:
      (typeof dataNode.message === "string" && dataNode.message.trim()) ||
      (typeof outer.message === "string" && outer.message.trim()) ||
      "Checkout validation successful",
    currency:
      (typeof dataNode.currency === "string" && dataNode.currency.trim()) ||
      "PKR",
    customer,
    deliveryAddress,
    shipping,
    payment,
    items,
    summary,
    subtotal,
    deliveryFee,
    platformFee,
    total,
    shopBreakdown,
    orderCreated: Boolean(dataNode.orderCreated ?? false),
    issues,
    isValid: issues.length === 0,
  };
}

export interface FriendlyCheckoutError {
  title: string;
  message: string;
  isAuthExpired: boolean;
  isEmptyCart: boolean;
  isPrepaidCodRestriction: boolean;
  prepaidProductIds: string[];
}

function extractPrepaidProductIds(rawData: unknown): string[] {
  const seen = new Set<string>();

  const collectFrom = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const rec = asRecord(node);
    const list = rec.productIds ?? rec.product_ids;
    if (Array.isArray(list)) {
      for (const entry of list) {
        if (typeof entry === "string" && entry.trim()) {
          seen.add(entry.trim());
        }
      }
    }
    if (rec.data && typeof rec.data === "object") collectFrom(rec.data);
    if (rec.details && typeof rec.details === "object")
      collectFrom(rec.details);
    if (rec.error && typeof rec.error === "object") collectFrom(rec.error);
  };

  collectFrom(rawData);
  return Array.from(seen);
}

function isPrepaidCodMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("prepaid-only") ||
    lower.includes("prepaid only") ||
    lower.includes("cash on delivery is not available") ||
    (lower.includes("prepaid") &&
      (lower.includes("cod") || lower.includes("cash on delivery")))
  );
}

export function formatCheckoutError(err: unknown): FriendlyCheckoutError {
  if (err instanceof ApiError) {
    const rawMsg = err.message || "";
    const lower = rawMsg.toLowerCase();
    const dataRec = asRecord(err.data);
    const nestedMsg =
      typeof dataRec.message === "string"
        ? dataRec.message
        : Array.isArray(dataRec.message)
          ? dataRec.message.filter((m) => typeof m === "string").join(" ")
          : "";
    const combinedMsg = `${rawMsg} ${nestedMsg}`.trim();
    const prepaidProductIds = extractPrepaidProductIds(err.data);

    if (err.statusCode === 401) {
      return {
        title: "Session Expired",
        message:
          "Your session has expired. Please sign in again to refresh your checkout preview.",
        isAuthExpired: true,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (err.statusCode === 403) {
      if (lower.includes("address")) {
        return {
          title: "Address Not Available",
          message:
            "The selected delivery address does not belong to your account. Please choose another address.",
          isAuthExpired: false,
          isEmptyCart: false,
          isPrepaidCodRestriction: false,
          prepaidProductIds: [],
        };
      }
      return {
        title: "Access Restricted",
        message:
          rawMsg || "Checkout preview is available for customer accounts only.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (isPrepaidCodMessage(combinedMsg)) {
      return {
        title: "Payment Method Unavailable",
        message:
          rawMsg ||
          "Cash on Delivery is not available because your cart contains prepaid-only product(s). Please select Online Payment.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: true,
        prepaidProductIds,
      };
    }

    if (lower.includes("empty") && lower.includes("cart")) {
      return {
        title: "Your Cart Is Empty",
        message:
          "Add at least one product to your cart before previewing checkout totals.",
        isAuthExpired: false,
        isEmptyCart: true,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (
      lower.includes("stock") ||
      lower.includes("quantity") ||
      lower.includes("out of stock")
    ) {
      return {
        title: "Stock Availability Issue",
        message:
          rawMsg ||
          "One or more items in your cart exceed available stock. Please update your bag.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (
      lower.includes("shop") ||
      lower.includes("seller") ||
      lower.includes("merchant")
    ) {
      return {
        title: "Merchant Unavailable",
        message:
          rawMsg ||
          "A shop or seller in your cart is currently inactive or unavailable.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (lower.includes("category")) {
      return {
        title: "Category Restricted",
        message:
          rawMsg ||
          "A product category in your cart is currently disabled. Remove the affected item to continue.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (lower.includes("address")) {
      return {
        title: "Invalid Delivery Address",
        message:
          rawMsg ||
          "Please select a valid delivery address saved to your account.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (
      lower.includes("shipping") ||
      lower.includes("courier") ||
      lower.includes("carrier")
    ) {
      return {
        title: "Shipping Unavailable",
        message:
          rawMsg ||
          "The selected shipping company is currently unavailable. Please choose another carrier.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    if (
      lower.includes("payment") ||
      lower.includes("cod") ||
      lower.includes("online")
    ) {
      return {
        title: "Payment Method Unavailable",
        message:
          rawMsg ||
          "The selected payment method is not currently enabled for this checkout.",
        isAuthExpired: false,
        isEmptyCart: false,
        isPrepaidCodRestriction: false,
        prepaidProductIds: [],
      };
    }

    return {
      title: "Unable to Calculate Checkout Preview",
      message:
        rawMsg ||
        "Something went wrong while validating your checkout details.",
      isAuthExpired: false,
      isEmptyCart: false,
      isPrepaidCodRestriction: false,
      prepaidProductIds: [],
    };
  }

  const fallbackMsg =
    err instanceof Error
      ? err.message
      : "Unable to calculate checkout preview.";
  const isPrepaidFallback = isPrepaidCodMessage(fallbackMsg);
  return {
    title: isPrepaidFallback
      ? "Payment Method Unavailable"
      : "Checkout Preview Error",
    message: fallbackMsg,
    isAuthExpired: false,
    isEmptyCart: false,
    isPrepaidCodRestriction: isPrepaidFallback,
    prepaidProductIds: [],
  };
}

export const checkoutService = {
  async previewCheckout(
    dto: CheckoutPreviewDto,
  ): Promise<ApiResponse<CheckoutPreviewResponse>> {
    const res = await apiClient.post<unknown>(
      ENDPOINTS.CHECKOUT_PREVIEW.path,
      dto,
    );
    const rec = asRecord(res);
    const normalized = normalizeCheckoutPreviewResponse(res);
    return {
      success: typeof rec.success === "boolean" ? rec.success : true,
      statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
      message: normalized.message,
      data: normalized,
      timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
    };
  },
};
