import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  ApiResponse,
  CreateShippingCompanyDto,
  PaginationMeta,
  PublicShippingCompany,
  ShippingCompany,
  ShippingCompanyQueryParams,
  UpdateShippingCompanyDto,
} from "@/types";

const ALLOWED_LOGO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_LOGO_BYTES = 5 * 1024 * 1024; // 5 MB

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

export function validateShippingLogoFile(file: File): string | null {
  if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
    return "Only JPEG, PNG, and WebP logo images are allowed.";
  }
  if (file.size > MAX_LOGO_BYTES) {
    return "Logo image size must not exceed 5 MB.";
  }
  return null;
}

export function normalizeShippingCompany(raw: unknown): ShippingCompany {
  const outer = asRecord(raw);
  const outerData = asRecord(outer.data);
  const rec = asRecord(
    outerData.shippingCompany ||
      outerData.company ||
      outer.shippingCompany ||
      outer.company ||
      outer.data ||
      outer,
  );

  const logoUrl =
    typeof rec.logoUrl === "string" && rec.logoUrl.trim()
      ? rec.logoUrl.trim()
      : typeof rec.logo_url === "string" && rec.logo_url.trim()
        ? rec.logo_url.trim()
        : null;

  const sameCityRaw = rec.sameCityCharge ?? rec.same_city_charge;
  const nationwideRaw = rec.nationwideCharge ?? rec.nationwide_charge;

  return {
    id: String(rec.id || ""),
    companyName:
      (typeof rec.companyName === "string" && rec.companyName) ||
      (typeof rec.company_name === "string" && rec.company_name) ||
      (typeof rec.name === "string" && rec.name) ||
      "",
    contactName:
      typeof rec.contactName === "string"
        ? rec.contactName
        : typeof rec.contact_name === "string"
          ? rec.contact_name
          : null,
    contactEmail:
      typeof rec.contactEmail === "string"
        ? rec.contactEmail
        : typeof rec.contact_email === "string"
          ? rec.contact_email
          : null,
    logoUrl,
    sameCityCharge:
      typeof sameCityRaw === "number" || typeof sameCityRaw === "string"
        ? sameCityRaw
        : null,
    nationwideCharge:
      typeof nationwideRaw === "number" || typeof nationwideRaw === "string"
        ? nationwideRaw
        : null,
    isEnabled: Boolean(rec.isEnabled ?? rec.is_enabled ?? true),
    isDefault: Boolean(rec.isDefault ?? rec.is_default ?? false),
    createdAt:
      typeof rec.createdAt === "string"
        ? rec.createdAt
        : typeof rec.created_at === "string"
          ? rec.created_at
          : new Date().toISOString(),
    updatedAt:
      typeof rec.updatedAt === "string"
        ? rec.updatedAt
        : typeof rec.updated_at === "string"
          ? rec.updated_at
          : new Date().toISOString(),
  };
}

function extractItems(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  const r = asRecord(response);
  if (Array.isArray(r.data)) return r.data;
  if (Array.isArray(r.items)) return r.items;
  if (Array.isArray(r.shippingCompanies)) return r.shippingCompanies;
  const nested = asRecord(r.data);
  if (Array.isArray(nested.items)) return nested.items;
  if (Array.isArray(nested.shippingCompanies)) return nested.shippingCompanies;
  return [];
}

function extractMeta(response: unknown): PaginationMeta | undefined {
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

function wrapSingleResponse(
  response: unknown,
  fallbackMessage: string,
): ApiResponse<ShippingCompany> {
  const rec = asRecord(response);
  return {
    success: typeof rec.success === "boolean" ? rec.success : true,
    statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
    message:
      typeof rec.message === "string" && rec.message.trim()
        ? rec.message.trim()
        : fallbackMessage,
    data: normalizeShippingCompany(response),
    timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
  };
}

function normalizePublicShippingCompany(raw: unknown): PublicShippingCompany {
  const rec = asRecord(raw);
  const logoUrl =
    typeof rec.logoUrl === "string" && rec.logoUrl.trim()
      ? rec.logoUrl.trim()
      : typeof rec.logo_url === "string" && rec.logo_url.trim()
        ? rec.logo_url.trim()
        : null;

  const sameCityNum = Number(rec.sameCityCharge ?? rec.same_city_charge ?? 0);
  const nationwideNum = Number(
    rec.nationwideCharge ?? rec.nationwide_charge ?? 0,
  );

  return {
    id: String(rec.id || ""),
    companyName:
      (typeof rec.companyName === "string" && rec.companyName) ||
      (typeof rec.company_name === "string" && rec.company_name) ||
      (typeof rec.name === "string" && rec.name) ||
      "",
    logoUrl,
    sameCityCharge: Number.isFinite(sameCityNum) ? sameCityNum : 0,
    nationwideCharge: Number.isFinite(nationwideNum) ? nationwideNum : 0,
    isDefault: Boolean(rec.isDefault ?? rec.is_default ?? false),
  };
}

export const shippingCompanyService = {
  async getPublicShippingCompanies(): Promise<
    ApiResponse<PublicShippingCompany[]>
  > {
    const res = await apiClient.get<ApiResponse<unknown[]> | unknown[]>(
      ENDPOINTS.PUBLIC_SHIPPING_COMPANIES.path,
      { skipAuth: true, skipRefreshRetry: true },
    );
    const rec = asRecord(res);
    const rawItems = Array.isArray(res) ? res : extractItems(res);
    return {
      success: typeof rec.success === "boolean" ? rec.success : true,
      statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
      message:
        typeof rec.message === "string" && rec.message.trim()
          ? rec.message.trim()
          : "Enabled shipping companies retrieved successfully.",
      data: rawItems
        .map(normalizePublicShippingCompany)
        .filter((company) => Boolean(company.id)),
      timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
    };
  },

  async getDefaultShippingCompany(): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.get<ApiResponse<unknown> | unknown>(
      ENDPOINTS.PUBLIC_SHIPPING_COMPANY_DEFAULT.path,
      { skipAuth: true, skipRefreshRetry: true },
    );
    return wrapSingleResponse(
      res,
      "Default shipping company retrieved successfully.",
    );
  },

  async getAdminShippingCompanies(
    params: ShippingCompanyQueryParams = {},
  ): Promise<ApiResponse<ShippingCompany[]>> {
    const qp = new URLSearchParams();
    qp.set("page", String(params.page && params.page >= 1 ? params.page : 1));
    const safeLimit = params.limit
      ? Math.min(100, Math.max(1, params.limit))
      : 10;
    qp.set("limit", String(safeLimit));
    if (params.search?.trim()) qp.set("search", params.search.trim());
    if (params.isEnabled !== undefined)
      qp.set("isEnabled", String(params.isEnabled));
    if (params.isDefault !== undefined)
      qp.set("isDefault", String(params.isDefault));
    if (params.sortBy) qp.set("sortBy", params.sortBy);
    if (params.sortOrder) qp.set("sortOrder", params.sortOrder);

    const res = await apiClient.get<ApiResponse<unknown[]> | unknown>(
      `${ENDPOINTS.ADMIN_SHIPPING_COMPANIES.path}?${qp.toString()}`,
    );
    const rec = asRecord(res);
    return {
      success: typeof rec.success === "boolean" ? rec.success : true,
      statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
      message:
        typeof rec.message === "string" && rec.message.trim()
          ? rec.message.trim()
          : "Shipping companies retrieved successfully.",
      data: extractItems(res).map(normalizeShippingCompany),
      meta: extractMeta(res),
      timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
    };
  },

  async getAdminShippingCompanyById(
    id: string,
  ): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.get<ApiResponse<unknown> | unknown>(
      `/admin/shipping-companies/${encodeURIComponent(id)}`,
    );
    return wrapSingleResponse(
      res,
      "Shipping company details retrieved successfully.",
    );
  },

  async createAdminShippingCompany(
    dto: CreateShippingCompanyDto,
  ): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.post<ApiResponse<unknown> | unknown>(
      ENDPOINTS.ADMIN_SHIPPING_COMPANY_CREATE.path,
      dto,
    );
    return wrapSingleResponse(res, "Shipping company created successfully.");
  },

  async updateAdminShippingCompany(
    id: string,
    dto: UpdateShippingCompanyDto,
  ): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.patch<ApiResponse<unknown> | unknown>(
      `/admin/shipping-companies/${encodeURIComponent(id)}`,
      dto,
    );
    return wrapSingleResponse(res, "Shipping company updated successfully.");
  },

  async deleteAdminShippingCompany(id: string): Promise<ApiResponse<unknown>> {
    return apiClient.delete<ApiResponse<unknown>>(
      `/admin/shipping-companies/${encodeURIComponent(id)}`,
    );
  },

  async setDefaultAdminShippingCompany(
    id: string,
  ): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.patch<ApiResponse<unknown> | unknown>(
      `/admin/shipping-companies/${encodeURIComponent(id)}/default`,
    );
    return wrapSingleResponse(
      res,
      "Default shipping company updated successfully.",
    );
  },

  async updateAdminShippingCompanyStatus(
    id: string,
    isEnabled: boolean,
  ): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.patch<ApiResponse<unknown> | unknown>(
      `/admin/shipping-companies/${encodeURIComponent(id)}/status`,
      { isEnabled },
    );
    return wrapSingleResponse(
      res,
      isEnabled
        ? "Shipping company enabled successfully."
        : "Shipping company disabled successfully.",
    );
  },

  async uploadAdminShippingCompanyLogo(
    id: string,
    file: File,
  ): Promise<ApiResponse<ShippingCompany>> {
    const validationError = validateShippingLogoFile(file);
    if (validationError) {
      throw new Error(validationError);
    }
    const formData = new FormData();
    formData.append("file", file);

    const res = await apiClient.patch<ApiResponse<unknown> | unknown>(
      `/admin/shipping-companies/${encodeURIComponent(id)}/logo`,
      formData,
    );
    return wrapSingleResponse(
      res,
      "Shipping company logo updated successfully.",
    );
  },

  async removeAdminShippingCompanyLogo(
    id: string,
  ): Promise<ApiResponse<ShippingCompany>> {
    const res = await apiClient.delete<ApiResponse<unknown> | unknown>(
      `/admin/shipping-companies/${encodeURIComponent(id)}/logo`,
    );
    return wrapSingleResponse(
      res,
      "Shipping company logo removed successfully.",
    );
  },
};
