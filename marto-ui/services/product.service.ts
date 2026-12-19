import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ApiNotAvailableError } from "@/lib/api/errors";
import { extractShopImages } from "@/lib/utils";
import {
  Product,
  ProductImage,
  ProductTag,
  ProductTagStatus,
  ApiResponse,
  ProductStatus,
  DiscountType,
  ProductAvailability,
  CreateProductDto,
  UpdateProductDto,
  AdminModerationProductStatus,
  AdminProductQueryParams,
  PaginationMeta,
} from "@/types";

export interface ProductFilterParams {
  search?: string;
  categoryId?: string;
  primary_category_id?: string;
  shop_category_id?: string;
  tagIds?: string[];
  shopId?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  availability?: ProductAvailability;
  status?: ProductStatus;
  sortBy?:
    | "product.created_at"
    | "product.final_price"
    | "product.name"
    | "product.stock_quantity"
    | "product.sold_count"
    | "product.rating_avg"
    | "product.updated_at";
  page?: number;
  limit?: number;
}

export function calculateFinalPrice(
  price: number,
  discountType: DiscountType = "NONE",
  discountValue: number = 0,
): number {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeVal = Math.max(0, Number(discountValue) || 0);
  if (discountType === "PERCENTAGE") {
    const pct = Math.min(100, safeVal);
    return Math.max(0, Math.round(safePrice - (safePrice * pct) / 100));
  }
  if (discountType === "FIXED") {
    return Math.max(0, Math.round(safePrice - safeVal));
  }
  return Math.round(safePrice);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function normalizeProductImages(rawImages: unknown): {
  urls: string[];
  productImages: ProductImage[];
} {
  if (!Array.isArray(rawImages) || rawImages.length === 0) {
    return { urls: [], productImages: [] };
  }

  if (typeof rawImages[0] === "string") {
    const strUrls = rawImages.filter(
      (u): u is string => typeof u === "string" && u.trim() !== "",
    );
    const productImages: ProductImage[] = strUrls.map((u, idx) => ({
      id: `img_${idx}`,
      url: u,
      image_url: u,
      is_primary: idx === 0,
      sort_order: idx,
    }));
    return { urls: strUrls, productImages };
  }

  const normalized: ProductImage[] = rawImages
    .map((item, idx) => {
      const img = asRecord(item);
      const url =
        (typeof img.image_url === "string" && img.image_url) ||
        (typeof img.url === "string" && img.url) ||
        (typeof img.secure_url === "string" && img.secure_url) ||
        "";
      return {
        id: String(img.id || `img_${idx}`),
        url,
        image_url: url,
        is_primary: Boolean(img.is_primary),
        sort_order: typeof img.sort_order === "number" ? img.sort_order : idx,
      };
    })
    .filter((i) => Boolean(i.url));

  const sorted = [...normalized].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary),
  );
  return {
    urls: sorted.map((i) => i.url),
    productImages: normalized,
  };
}

function normalizeProductTags(
  rawTags: unknown,
  rawTagIds: unknown,
): {
  tags: string[];
  tagIds: string[];
  productTags: ProductTag[];
} {
  const productTags: ProductTag[] = [];
  const tagNames: string[] = [];
  const idSet = new Set<string>();

  if (Array.isArray(rawTagIds)) {
    for (const id of rawTagIds) {
      if (typeof id === "string" && id.trim()) {
        idSet.add(id.trim());
      }
    }
  }

  if (Array.isArray(rawTags)) {
    for (const item of rawTags) {
      if (typeof item === "string") {
        const trimmed = item.trim();
        if (trimmed) {
          tagNames.push(trimmed);
          // Support legacy/UUID arrays if tags array carries UUID strings
          if (
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
              trimmed,
            )
          ) {
            idSet.add(trimmed);
          }
        }
      } else if (item && typeof item === "object") {
        const outer = asRecord(item);
        const rec =
          outer.tag && typeof outer.tag === "object"
            ? asRecord(outer.tag)
            : outer;
        const id = String(rec.id || outer.tag_id || outer.tagId || "").trim();
        const name = typeof rec.name === "string" ? rec.name.trim() : "";
        if (id) {
          idSet.add(id);
          productTags.push({
            id,
            name: name || id,
            slug:
              typeof rec.slug === "string" && rec.slug
                ? rec.slug
                : (name || id).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            status: (typeof rec.status === "string"
              ? rec.status.toUpperCase()
              : "ACTIVE") as ProductTagStatus,
          });
        }
        if (name) {
          tagNames.push(name);
        }
      }
    }
  }

  return {
    tags: tagNames,
    tagIds: Array.from(idSet),
    productTags,
  };
}

export function normalizeBackendProduct(raw: unknown): Product {
  const outer = asRecord(raw);
  const outerData = asRecord(outer.data);
  const p = asRecord(outerData.product || outer.product || outer.data || outer);
  const shopObj = asRecord(p.shop);
  const shopSellerObj = asRecord(shopObj.seller);
  const sellerObj = asRecord(p.seller);
  const sellerUserObj = asRecord(sellerObj.user || shopSellerObj.user);
  const primaryCatObj = asRecord(p.primary_category || p.primaryCategory);

  const price = Number(p.price ?? 0);
  const discountType: DiscountType =
    p.discount_type === "PERCENTAGE" ||
    p.discount_type === "FIXED" ||
    p.discount_type === "NONE"
      ? p.discount_type
      : Number(p.discount ?? 0) > 0
        ? "PERCENTAGE"
        : "NONE";
  const discountValue = Number(p.discount_value ?? p.discount ?? 0);
  const finalPrice =
    p.final_price !== undefined
      ? Number(p.final_price)
      : p.finalPrice !== undefined
        ? Number(p.finalPrice)
        : calculateFinalPrice(price, discountType, discountValue);

  const primaryCatId = String(
    p.primary_category_id || primaryCatObj.id || p.categoryId || "",
  );

  const rawShopCats = Array.isArray(p.shop_categories)
    ? p.shop_categories
    : p.shop_category && typeof p.shop_category === "object"
      ? [p.shop_category]
      : [];

  const shopCatIds: string[] = Array.isArray(p.shop_category_ids)
    ? p.shop_category_ids.map(String)
    : rawShopCats.map((c) => String(asRecord(c).id || "")).filter(Boolean);

  const { urls, productImages } = normalizeProductImages(
    p.images || p.product_images,
  );
  const { tags, tagIds, productTags } = normalizeProductTags(
    p.tags ?? p.product_tags ?? p.productTags,
    p.tagIds ?? p.tag_ids,
  );

  const discountPct =
    discountType === "PERCENTAGE"
      ? discountValue
      : price > 0 && finalPrice < price
        ? Math.round(((price - finalPrice) / price) * 100)
        : 0;

  const name = typeof p.name === "string" ? p.name : "";
  const stockQty = Number(p.stock_quantity ?? p.stock ?? 0);
  const derivedAvailability: ProductAvailability =
    p.availability === "IN_STOCK" || p.availability === "OUT_OF_STOCK"
      ? p.availability
      : stockQty > 0
        ? "IN_STOCK"
        : "OUT_OF_STOCK";

  const sellerBusinessName =
    (typeof sellerObj.business_name === "string" && sellerObj.business_name) ||
    (typeof shopSellerObj.business_name === "string" &&
      shopSellerObj.business_name) ||
    undefined;
  const sellerName =
    (typeof sellerUserObj.name === "string" && sellerUserObj.name) ||
    (typeof sellerObj.name === "string" && sellerObj.name) ||
    undefined;
  const sellerEmail =
    (typeof sellerObj.business_email === "string" &&
      sellerObj.business_email) ||
    (typeof shopSellerObj.business_email === "string" &&
      shopSellerObj.business_email) ||
    (typeof sellerUserObj.email === "string" && sellerUserObj.email) ||
    undefined;

  const rawRemovedBy =
    typeof p.removed_by === "string" && p.removed_by.trim()
      ? p.removed_by.trim().toUpperCase()
      : null;
  const removedBy: "SELLER" | "ADMIN" | null =
    rawRemovedBy === "SELLER" || rawRemovedBy === "ADMIN" ? rawRemovedBy : null;
  const removedAt =
    typeof p.removed_at === "string" && p.removed_at.trim()
      ? p.removed_at.trim()
      : null;
  const disabledBy =
    typeof p.disabled_by === "string" && p.disabled_by.trim()
      ? p.disabled_by.trim()
      : null;
  const { logoUrl: shopLogo, coverImageUrl: shopCoverImage } =
    extractShopImages(shopObj);
  return {
    id: String(p.id || ""),
    sellerId: String(
      p.seller_id || p.sellerId || shopObj.seller_id || sellerObj.id || "",
    ),
    sellerName,
    sellerBusinessName,
    sellerEmail,
    shopId: String(p.shop_id || p.shopId || shopObj.id || ""),
    shopName: typeof shopObj.name === "string" ? shopObj.name : undefined,
    shopCity: typeof shopObj.city === "string" ? shopObj.city : undefined,
    shopStatus: typeof shopObj.status === "string" ? shopObj.status : undefined,
    shopSlug: typeof shopObj.slug === "string" ? shopObj.slug : undefined,
    shopLogo,
    shopCoverImage,
    categoryId: primaryCatId,
    primary_category_id: primaryCatId,
    primaryCategoryName:
      (typeof primaryCatObj.name === "string" && primaryCatObj.name) ||
      (typeof p.primary_category_name === "string" &&
        p.primary_category_name) ||
      undefined,
    shop_category_ids: shopCatIds,
    shop_categories:
      rawShopCats.length > 0
        ? rawShopCats.map((c) => {
            const rec = asRecord(c);
            return {
              id: String(rec.id || ""),
              name: String(rec.name || ""),
              slug: typeof rec.slug === "string" ? rec.slug : undefined,
            };
          })
        : undefined,
    name,
    slug:
      typeof p.slug === "string" && p.slug
        ? p.slug
        : name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    description: typeof p.description === "string" ? p.description : "",
    price,
    discount: discountPct,
    discount_type: discountType,
    discount_value: discountValue,
    sale_starts_at:
      typeof p.sale_starts_at === "string" ? p.sale_starts_at : null,
    sale_ends_at: typeof p.sale_ends_at === "string" ? p.sale_ends_at : null,
    finalPrice,
    images: urls,
    productImages,
    stock: stockQty,
    low_stock_threshold:
      p.low_stock_threshold !== undefined ? Number(p.low_stock_threshold) : 5,
    brand: typeof p.brand === "string" ? p.brand : "",
    tags,
    tagIds,
    productTags: productTags.length > 0 ? productTags : undefined,
    weightKg: p.weight !== undefined ? Number(p.weight) : undefined,
    prepaidFlag: Boolean(p.is_prepaid_only ?? p.prepaidFlag),
    is_prepaid_only: Boolean(p.is_prepaid_only ?? p.prepaidFlag),
    sold_count: Number(p.sold_count ?? 0),
    status: (typeof p.status === "string"
      ? p.status
      : "ACTIVE") as ProductStatus,
    availability: derivedAvailability,
    rating:
      typeof p.rating_avg === "number"
        ? p.rating_avg
        : typeof p.rating === "number"
          ? p.rating
          : undefined,
    reviewsCount:
      typeof p.reviews_count === "number"
        ? p.reviews_count
        : typeof p.reviewsCount === "number"
          ? p.reviewsCount
          : 0,
    createdAt:
      typeof p.created_at === "string"
        ? p.created_at
        : typeof p.createdAt === "string"
          ? p.createdAt
          : new Date().toISOString(),
    updatedAt:
      typeof p.updated_at === "string"
        ? p.updated_at
        : typeof p.updatedAt === "string"
          ? p.updatedAt
          : new Date().toISOString(),
  };
}
function extractItems(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  const r = asRecord(response);
  if (Array.isArray(r.data)) return r.data;
  if (Array.isArray(r.products)) return r.products;
  const nested = asRecord(r.data);
  if (Array.isArray(nested.items)) return nested.items;
  if (Array.isArray(nested.products)) return nested.products;
  if (Array.isArray(nested.similarProducts)) return nested.similarProducts;
  return [];
}

function extractPaginationMeta(response: unknown): PaginationMeta | undefined {
  const r = asRecord(response);
  const nested = asRecord(r.data);
  const rawMeta =
    (r.meta && typeof r.meta === "object" ? asRecord(r.meta) : null) ||
    (nested.meta && typeof nested.meta === "object"
      ? asRecord(nested.meta)
      : null) ||
    (r.pagination && typeof r.pagination === "object"
      ? asRecord(r.pagination)
      : null);

  if (!rawMeta) return undefined;

  return {
    total: typeof rawMeta.total === "number" ? rawMeta.total : undefined,
    page: typeof rawMeta.page === "number" ? rawMeta.page : undefined,
    limit: typeof rawMeta.limit === "number" ? rawMeta.limit : undefined,
    totalPages:
      typeof rawMeta.totalPages === "number" ? rawMeta.totalPages : undefined,
    hasNextPage:
      typeof rawMeta.hasNextPage === "boolean"
        ? rawMeta.hasNextPage
        : undefined,
    hasPreviousPage:
      typeof rawMeta.hasPreviousPage === "boolean"
        ? rawMeta.hasPreviousPage
        : undefined,
  };
}

export const productService = {
  async getPublicProducts(
    filters: ProductFilterParams = {},
  ): Promise<ApiResponse<Product[]>> {
    const qp = new URLSearchParams();
    if (filters.status) qp.set("status", filters.status);
    const primaryCatId = filters.primary_category_id || filters.categoryId;
    if (primaryCatId) qp.set("primary_category_id", primaryCatId);
    if (filters.shop_category_id)
      qp.set("shop_category_id", filters.shop_category_id);
    if (filters.availability) {
      qp.set("availability", filters.availability);
    } else if (filters.inStockOnly) {
      qp.set("availability", "IN_STOCK");
    }
    if (filters.minPrice !== undefined)
      qp.set("min_price", String(filters.minPrice));
    if (filters.maxPrice !== undefined)
      qp.set("max_price", String(filters.maxPrice));
    if (filters.search?.trim()) qp.set("search", filters.search.trim());
    if (filters.shopId) qp.set("shop_id", filters.shopId);
    if (filters.page) qp.set("page", String(filters.page));
    if (filters.limit) qp.set("limit", String(filters.limit));
    if (filters.sortBy) qp.set("sortBy", filters.sortBy);
    if (filters.tagIds && filters.tagIds.length > 0) {
      const uniqueTagIds = Array.from(
        new Set(filters.tagIds.map((id) => id.trim()).filter(Boolean)),
      );
      for (const tagId of uniqueTagIds) {
        qp.append("tagIds", tagId);
      }
    }

    const qs = qp.toString();
    const response = await apiClient.get<ApiResponse<unknown[]>>(
      `${ENDPOINTS.PUBLIC_PRODUCTS.path}${qs ? `?${qs}` : ""}`,
      { skipAuth: true, skipRefreshRetry: true },
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product[]>),
      data: extractItems(response).map(normalizeBackendProduct),
    };
  },

  async getPublicProductById(productId: string): Promise<ApiResponse<Product>> {
    const response = await apiClient.get<ApiResponse<unknown>>(
      `/products/${encodeURIComponent(productId)}`,
      { skipAuth: true, skipRefreshRetry: true },
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async getSimilarPublicProducts(
    productId: string,
    limit = 10,
  ): Promise<ApiResponse<Product[]>> {
    const safeLimit = Math.min(
      20,
      Math.max(1, Math.round(Number(limit) || 10)),
    );
    const response = await apiClient.get<ApiResponse<unknown[]>>(
      `/products/${encodeURIComponent(productId)}/similar?limit=${safeLimit}`,
      { skipAuth: true, skipRefreshRetry: true },
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product[]>),
      data: extractItems(response).map(normalizeBackendProduct),
    };
  },

  async getSellerShopProducts(
    shopId: string,
    params?: {
      page?: number;
      limit?: number;
      search?: string;
      status?: ProductStatus;
      primary_category_id?: string;
      shop_category_id?: string;
      availability?: ProductAvailability;
      min_price?: number;
      max_price?: number;
      sortBy?: ProductFilterParams["sortBy"];
    },
  ): Promise<ApiResponse<Product[]>> {
    const qp = new URLSearchParams();
    qp.set("page", String(params?.page || 1));
    qp.set("limit", String(Math.min(100, params?.limit || 20)));
    if (params?.search?.trim()) qp.set("search", params.search.trim());
    if (params?.status) qp.set("status", params.status);
    if (params?.primary_category_id)
      qp.set("primary_category_id", params.primary_category_id);
    if (params?.shop_category_id)
      qp.set("shop_category_id", params.shop_category_id);
    if (params?.availability) qp.set("availability", params.availability);
    if (params?.min_price !== undefined)
      qp.set("min_price", String(params.min_price));
    if (params?.max_price !== undefined)
      qp.set("max_price", String(params.max_price));
    if (params?.sortBy) qp.set("sortBy", params.sortBy);

    const response = await apiClient.get<ApiResponse<unknown[]>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products?${qp.toString()}`,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product[]>),
      data: extractItems(response).map(normalizeBackendProduct),
    };
  },

  async getSellerShopProductById(
    shopId: string,
    productId: string,
  ): Promise<ApiResponse<Product>> {
    const response = await apiClient.get<ApiResponse<unknown>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(productId)}`,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async createSellerShopProduct(
    shopId: string,
    dto: CreateProductDto,
  ): Promise<ApiResponse<Product>> {
    const response = await apiClient.post<ApiResponse<unknown>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products`,
      dto,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async updateSellerShopProduct(
    shopId: string,
    productId: string,
    dto: UpdateProductDto,
  ): Promise<ApiResponse<Product>> {
    const response = await apiClient.patch<ApiResponse<unknown>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(productId)}`,
      dto,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async updateSellerShopProductStatus(
    shopId: string,
    productId: string,
    status: "ACTIVE" | "DISABLED",
  ): Promise<ApiResponse<Product>> {
    const response = await apiClient.patch<ApiResponse<unknown>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(productId)}/status`,
      { status },
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async deleteSellerShopProduct(
    shopId: string,
    productId: string,
  ): Promise<ApiResponse<null>> {
    return apiClient.delete<ApiResponse<null>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(productId)}`,
    );
  },

  async uploadSellerProductImages(
    shopId: string,
    productId: string,
    formData: FormData,
  ): Promise<ApiResponse<Product>> {
    const response = await apiClient.post<ApiResponse<unknown>>(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(productId)}/images`,
      formData,
    );
    const refreshed = await this.getSellerShopProductById(shopId, productId);
    return {
      ...refreshed,
      message:
        (asRecord(response).message as string) ||
        "Product images uploaded successfully.",
    };
  },

  async setPrimaryProductImage(
    shopId: string,
    productId: string,
    imageId: string,
  ): Promise<ApiResponse<Product>> {
    await apiClient.patch(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(
        productId,
      )}/images/${encodeURIComponent(imageId)}/primary`,
    );
    return this.getSellerShopProductById(shopId, productId);
  },

  async deleteProductImage(
    shopId: string,
    productId: string,
    imageId: string,
  ): Promise<ApiResponse<Product>> {
    await apiClient.delete(
      `/seller/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(
        productId,
      )}/images/${encodeURIComponent(imageId)}`,
    );
    return this.getSellerShopProductById(shopId, productId);
  },

  // async getAdminProducts(): Promise<ApiResponse<Product[]>> {
  //   throw new ApiNotAvailableError(
  //     "ADMIN_PRODUCTS",
  //     ENDPOINTS.ADMIN_PRODUCTS.method,
  //     ENDPOINTS.ADMIN_PRODUCTS.path,
  //     "Super Admin global product moderation endpoint is not yet exposed by the backend.",
  //   );
  // },

  async getAdminProducts(
    params: AdminProductQueryParams = {},
  ): Promise<ApiResponse<Product[]>> {
    const qp = new URLSearchParams();
    if (params.status) qp.set("status", params.status);
    if (params.primary_category_id)
      qp.set("primary_category_id", params.primary_category_id);
    if (params.shop_category_id)
      qp.set("shop_category_id", params.shop_category_id);
    if (params.availability) qp.set("availability", params.availability);
    if (
      params.min_price !== undefined &&
      !Number.isNaN(params.min_price) &&
      params.min_price >= 0
    ) {
      qp.set("min_price", String(params.min_price));
    }
    if (
      params.max_price !== undefined &&
      !Number.isNaN(params.max_price) &&
      params.max_price >= 0
    ) {
      qp.set("max_price", String(params.max_price));
    }
    if (params.sortBy) qp.set("sortBy", params.sortBy);
    if (params.tagIds && params.tagIds.length > 0) {
      const uniqueTagIds = Array.from(
        new Set(params.tagIds.map((id) => id.trim()).filter(Boolean)),
      );
      for (const tagId of uniqueTagIds) {
        qp.append("tagIds", tagId);
      }
    }
    if (params.page !== undefined && params.page > 1) {
      qp.set("page", String(params.page));
    }

    const qs = qp.toString();
    const response = await apiClient.get<ApiResponse<unknown[]>>(
      `${ENDPOINTS.ADMIN_PRODUCTS.path}${qs ? `?${qs}` : ""}`,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product[]>),
      data: extractItems(response).map(normalizeBackendProduct),
      meta: extractPaginationMeta(response),
    };
  },

  async getAdminProductById(productId: string): Promise<ApiResponse<Product>> {
    const response = await apiClient.get<ApiResponse<unknown>>(
      `/admin/products/${encodeURIComponent(productId)}`,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async updateAdminProductStatus(
    productId: string,
    status: AdminModerationProductStatus,
  ): Promise<ApiResponse<Product>> {
    const response = await apiClient.patch<ApiResponse<unknown>>(
      `/admin/products/${encodeURIComponent(productId)}/status`,
      { status },
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },

  async restoreAdminProduct(productId: string): Promise<ApiResponse<Product>> {
    const response = await apiClient.patch<ApiResponse<unknown>>(
      `/admin/products/${encodeURIComponent(productId)}/restore`,
    );
    return {
      ...(asRecord(response) as unknown as ApiResponse<Product>),
      data: normalizeBackendProduct(response),
    };
  },
};
