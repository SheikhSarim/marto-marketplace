import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ApiNotAvailableError } from "@/lib/api/errors";
import { extractShopImages, resolveAssetUrl } from "@/lib/utils";
import { normalizeBackendProduct } from "@/services/product.service";
import {
  Shop,
  Product,
  ShopShippingOption,
  ApiResponse,
  PaginationMeta,
  ShopStatus,
  UpdateShopDto,
  ShopOpeningHours,
  ShopCategorySummary,
  PublicShopsQueryParams,
} from "@/types";

function unwrapRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const data = r.data as Record<string, unknown> | undefined;
  const shop = (data?.shop || r.shop || data || r) as Record<string, unknown>;
  return shop && typeof shop === "object" ? shop : {};
}

function extractShopCategory(
  s: Record<string, unknown>,
): ShopCategorySummary | null {
  const rawCat =
    (s.shopCategory && typeof s.shopCategory === "object"
      ? (s.shopCategory as Record<string, unknown>)
      : null) ||
    (s.shop_category && typeof s.shop_category === "object"
      ? (s.shop_category as Record<string, unknown>)
      : null) ||
    (s.category && typeof s.category === "object"
      ? (s.category as Record<string, unknown>)
      : null);

  if (!rawCat) return null;
  const name = typeof rawCat.name === "string" ? rawCat.name.trim() : "";
  const id = typeof rawCat.id === "string" ? rawCat.id : "";
  if (!name && !id) return null;
  return {
    id,
    name,
    ...(typeof rawCat.slug === "string" ? { slug: rawCat.slug } : {}),
  };
}

function extractProductCount(s: Record<string, unknown>): number | undefined {
  const raw = s.productCount ?? s.product_count ?? s.products_count;
  if (raw === undefined || raw === null || raw === "") return undefined;
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.floor(num);
}

function extractPaginationMeta(raw: unknown): PaginationMeta | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const nested =
    r.data && typeof r.data === "object"
      ? (r.data as Record<string, unknown>)
      : {};
  const rawMeta =
    (r.meta && typeof r.meta === "object"
      ? (r.meta as Record<string, unknown>)
      : null) ||
    (nested.meta && typeof nested.meta === "object"
      ? (nested.meta as Record<string, unknown>)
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

function extractShippingOptions(
  s: Record<string, unknown>,
  outerData?: Record<string, unknown>,
): ShopShippingOption[] | undefined {
  const rawList = Array.isArray(s.shipping_options)
    ? s.shipping_options
    : Array.isArray(s.shippingOptions)
      ? s.shippingOptions
      : Array.isArray(outerData?.shipping_options)
        ? outerData.shipping_options
        : Array.isArray(outerData?.shippingOptions)
          ? outerData.shippingOptions
          : undefined;

  if (!rawList) return undefined;

  return rawList
    .map((entry, idx): ShopShippingOption | null => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const companyName =
        (typeof item.companyName === "string" && item.companyName.trim()) ||
        (typeof item.company_name === "string" && item.company_name.trim()) ||
        (typeof item.name === "string" && item.name.trim()) ||
        "";
      if (!companyName) return null;

      const rawLogo =
        typeof item.logoUrl === "string"
          ? item.logoUrl
          : typeof item.logo_url === "string"
            ? item.logo_url
            : null;
      const sameCityRaw = item.sameCityCharge ?? item.same_city_charge;
      const nationwideRaw = item.nationwideCharge ?? item.nationwide_charge;

      return {
        id: String(item.id || `shipping-${idx}`),
        companyName,
        logoUrl: resolveAssetUrl(rawLogo) ?? null,
        sameCityCharge:
          typeof sameCityRaw === "number" || typeof sameCityRaw === "string"
            ? sameCityRaw
            : null,
        nationwideCharge:
          typeof nationwideRaw === "number" || typeof nationwideRaw === "string"
            ? nationwideRaw
            : null,
        isDefault: Boolean(item.isDefault ?? item.is_default ?? false),
        isEnabled:
          typeof item.isEnabled === "boolean"
            ? item.isEnabled
            : typeof item.is_enabled === "boolean"
              ? item.is_enabled
              : true,
      };
    })
    .filter((entry): entry is ShopShippingOption => entry !== null);
}

export function normalizeBackendShop(raw: unknown): Shop {
  const outer =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const outerData =
    outer.data && typeof outer.data === "object"
      ? (outer.data as Record<string, unknown>)
      : undefined;
  const s = unwrapRecord(raw);
  const shopCategory = extractShopCategory(s);
  const sellerObj =
    (s.seller as Record<string, unknown> | undefined) ?? undefined;

  const openingHoursObj =
    s.opening_hours && typeof s.opening_hours === "object"
      ? (s.opening_hours as ShopOpeningHours)
      : null;

  const id = String(s.id || "");
  const name = typeof s.name === "string" ? s.name : "";
  const slug =
    typeof s.slug === "string" && s.slug
      ? s.slug
      : name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const city = typeof s.city === "string" ? s.city : "";
  const status = (
    typeof s.status === "string" ? s.status : "ACTIVE"
  ) as ShopStatus;
  const { logoUrl, coverImageUrl } = extractShopImages(s);
  const isFeatured =
    typeof s.is_featured === "boolean"
      ? s.is_featured
      : typeof s.isFeatured === "boolean"
        ? s.isFeatured
        : undefined;
  const productCount =
    extractProductCount(s) ?? extractProductCount(outerData ?? {});

  const rawProducts = Array.isArray(s.products)
    ? s.products
    : Array.isArray(outerData?.products)
      ? outerData.products
      : undefined;

  const products: Product[] | undefined = rawProducts
    ? rawProducts.map((entry) => {
        const prod = normalizeBackendProduct(entry);
        return {
          ...prod,
          shopId: prod.shopId || id,
          shopName: prod.shopName || name,
          shopCity: prod.shopCity || city,
          shopSlug: prod.shopSlug || slug,
          shopStatus: prod.shopStatus || status,
          shopLogo: prod.shopLogo ?? logoUrl ?? undefined,
          shopCoverImage: prod.shopCoverImage ?? coverImageUrl ?? undefined,
        };
      })
    : undefined;

  const shippingOptions = extractShippingOptions(s, outerData);

  return {
    id,
    sellerId: String(s.seller_id || s.sellerId || sellerObj?.id || ""),
    name,
    slug,
    description: typeof s.description === "string" ? s.description : "",
    logo: logoUrl,
    logo_url: logoUrl ?? null,
    logoUrl: logoUrl ?? null,
    coverImage: coverImageUrl,
    cover_image: coverImageUrl,
    cover_image_url: coverImageUrl ?? null,
    coverImageUrl: coverImageUrl ?? null,
    shopCategory,
    category:
      (typeof s.custom_category_name === "string" && s.custom_category_name) ||
      shopCategory?.name ||
      (typeof s.category_name === "string" && s.category_name) ||
      (typeof s.category === "string" && s.category) ||
      "Uncategorized",
    category_name:
      shopCategory?.name ||
      (typeof s.category_name === "string" && s.category_name) ||
      (typeof s.category === "string" && s.category) ||
      undefined,
    shop_category_id:
      (typeof s.shop_category_id === "string" && s.shop_category_id) ||
      (typeof s.shopCategoryId === "string" && s.shopCategoryId) ||
      shopCategory?.id ||
      undefined,
    custom_category_name:
      typeof s.custom_category_name === "string"
        ? s.custom_category_name
        : undefined,
    is_featured: isFeatured,
    productCount,
    ...(products !== undefined ? { products } : {}),
    ...(shippingOptions !== undefined
      ? { shipping_options: shippingOptions }
      : {}),
    address: typeof s.address === "string" ? s.address : "",
    city,
    contactEmail:
      (typeof s.contact_email === "string" && s.contact_email) ||
      (typeof s.contactEmail === "string" && s.contactEmail) ||
      "",
    contact_email:
      (typeof s.contact_email === "string" && s.contact_email) ||
      (typeof s.contactEmail === "string" && s.contactEmail) ||
      "",
    contactPhone:
      (typeof s.contact_phone === "string" && s.contact_phone) ||
      (typeof s.contactPhone === "string" && s.contactPhone) ||
      "",
    contact_phone:
      (typeof s.contact_phone === "string" && s.contact_phone) ||
      (typeof s.contactPhone === "string" && s.contactPhone) ||
      "",
    openingHours:
      typeof s.opening_hours === "string"
        ? s.opening_hours
        : typeof s.openingHours === "string"
          ? s.openingHours
          : undefined,
    opening_hours: openingHoursObj,
    deliveryInfo:
      (typeof s.delivery_information === "string" && s.delivery_information) ||
      (typeof s.deliveryInfo === "string" && s.deliveryInfo) ||
      "",
    delivery_information:
      (typeof s.delivery_information === "string" && s.delivery_information) ||
      (typeof s.deliveryInfo === "string" && s.deliveryInfo) ||
      "",
    deliveryFee:
      typeof s.delivery_fee === "number"
        ? s.delivery_fee
        : typeof s.deliveryFee === "number"
          ? s.deliveryFee
          : null,
    estimatedDeliveryTime:
      typeof s.estimated_delivery_time === "string"
        ? s.estimated_delivery_time
        : typeof s.estimatedDeliveryTime === "string"
          ? s.estimatedDeliveryTime
          : undefined,
    rating: typeof s.rating === "number" ? s.rating : undefined,
    totalReviews:
      typeof s.total_reviews === "number" ? s.total_reviews : undefined,
    status,
    createdAt:
      (typeof s.created_at === "string" && s.created_at) ||
      (typeof s.createdAt === "string" && s.createdAt) ||
      new Date().toISOString(),
    updatedAt:
      (typeof s.updated_at === "string" && s.updated_at) ||
      (typeof s.updatedAt === "string" && s.updatedAt) ||
      new Date().toISOString(),
  };
}

export const shopService = {
  async getPublicShops(
    params?: PublicShopsQueryParams,
  ): Promise<ApiResponse<Shop[]>> {
    if (!ENDPOINTS.PUBLIC_SHOPS.available) {
      throw new ApiNotAvailableError(
        "PUBLIC_SHOPS",
        ENDPOINTS.PUBLIC_SHOPS.method,
        ENDPOINTS.PUBLIC_SHOPS.path,
        "Public shop directory listing is not yet exposed by the backend API.",
      );
    }

    const qp = new URLSearchParams();
    if (params?.page !== undefined) qp.set("page", String(params.page));
    if (params?.limit !== undefined) qp.set("limit", String(params.limit));
    if (params?.search?.trim()) qp.set("search", params.search.trim());
    if (params?.shopCategoryId?.trim()) {
      qp.set("shopCategoryId", params.shopCategoryId.trim());
    }
    if (params?.featured !== undefined)
      qp.set("featured", String(params.featured));
    if (params?.sortBy) qp.set("sortBy", params.sortBy);
    if (params?.sortOrder) qp.set("sortOrder", params.sortOrder);

    const qs = qp.toString();
    const res = await apiClient.get<ApiResponse<unknown[]>>(
      `${ENDPOINTS.PUBLIC_SHOPS.path}${qs ? `?${qs}` : ""}`,
      {
        skipAuth: true,
        skipRefreshRetry: true,
      },
    );
    const list = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res)
        ? res
        : [];
    const meta = extractPaginationMeta(res);
    return {
      ...(res && typeof res === "object"
        ? res
        : { success: true, statusCode: 200, message: "" }),
      data: list.map(normalizeBackendShop),
      ...(meta ? { meta } : {}),
    };
  },

  async getPublicShopById(shopId: string): Promise<ApiResponse<Shop>> {
    if (!ENDPOINTS.PUBLIC_SHOP_DETAIL.available) {
      throw new ApiNotAvailableError(
        "PUBLIC_SHOP_DETAIL",
        ENDPOINTS.PUBLIC_SHOP_DETAIL.method,
        ENDPOINTS.PUBLIC_SHOP_DETAIL.path,
        "Public shop storefront detail API is not yet exposed by the backend.",
      );
    }
    const res = await apiClient.get<ApiResponse<unknown>>(
      `/shops/${encodeURIComponent(shopId)}`,
      { skipAuth: true, skipRefreshRetry: true },
    );
    return {
      ...(res && typeof res === "object"
        ? res
        : { success: true, statusCode: 200, message: "" }),
      data: normalizeBackendShop(res),
    };
  },

  async getMyShop(): Promise<ApiResponse<Shop>> {
    if (!ENDPOINTS.SELLER_MY_SHOP.available) {
      throw new ApiNotAvailableError(
        "SELLER_MY_SHOP",
        "GET",
        ENDPOINTS.SELLER_MY_SHOP.path,
      );
    }
    const response = await apiClient.get<ApiResponse<unknown>>(
      ENDPOINTS.SELLER_MY_SHOP.path,
    );
    return {
      ...response,
      data: normalizeBackendShop(response),
    };
  },

  async updateMyShop(dto: UpdateShopDto): Promise<ApiResponse<Shop>> {
    if (!ENDPOINTS.SELLER_UPDATE_SHOP.available) {
      throw new ApiNotAvailableError(
        "SELLER_UPDATE_SHOP",
        "PATCH",
        ENDPOINTS.SELLER_UPDATE_SHOP.path,
      );
    }
    const response = await apiClient.patch<ApiResponse<unknown>>(
      ENDPOINTS.SELLER_UPDATE_SHOP.path,
      dto,
    );
    return {
      ...response,
      data: normalizeBackendShop(response),
    };
  },

  async updateMyShopImages(formData: FormData): Promise<ApiResponse<Shop>> {
    if (!ENDPOINTS.SELLER_UPDATE_SHOP_IMAGES.available) {
      throw new ApiNotAvailableError(
        "SELLER_UPDATE_SHOP_IMAGES",
        "PATCH",
        ENDPOINTS.SELLER_UPDATE_SHOP_IMAGES.path,
      );
    }
    const response = await apiClient.patch<ApiResponse<unknown>>(
      ENDPOINTS.SELLER_UPDATE_SHOP_IMAGES.path,
      formData,
    );
    return {
      ...response,
      data: normalizeBackendShop(response),
    };
  },

  async updateMyShopStatus(
    status: "ACTIVE" | "INACTIVE",
  ): Promise<ApiResponse<Shop>> {
    if (!ENDPOINTS.SELLER_UPDATE_SHOP_STATUS.available) {
      throw new ApiNotAvailableError(
        "SELLER_UPDATE_SHOP_STATUS",
        "PATCH",
        ENDPOINTS.SELLER_UPDATE_SHOP_STATUS.path,
      );
    }
    const response = await apiClient.patch<ApiResponse<unknown>>(
      ENDPOINTS.SELLER_UPDATE_SHOP_STATUS.path,
      { status },
    );
    return {
      ...response,
      data: normalizeBackendShop(response),
    };
  },
};
