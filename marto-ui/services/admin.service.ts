import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ApiNotAvailableError } from "@/lib/api/errors";
import { validateAvatarFile } from "@/services/user.service";
import {
  PlatformSettings,
  AuditLog,
  ApiResponse,
  ShopStatus,
  AdminShopRecord,
  Seller,
  CustomerAccountStatus,
  AdminCustomerListItem,
  AdminCustomerDetail,
  UpdatePlatformFeeDto,
} from "@/types";
function normalizePlatformSettings(raw: unknown): PlatformSettings {
  const outer =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const data =
    outer.data && typeof outer.data === "object"
      ? (outer.data as Record<string, unknown>)
      : outer;

  const rawFee = data.platformFee ?? data.platform_fee;
  const parsedFee = typeof rawFee === "number" ? rawFee : Number(rawFee);
  const platformFee =
    Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 10;

  const currency =
    typeof data.currency === "string" && data.currency.trim()
      ? data.currency.trim().toUpperCase()
      : "PKR";

  const updatedAt =
    typeof data.updatedAt === "string" && data.updatedAt.trim()
      ? data.updatedAt.trim()
      : typeof data.updated_at === "string" && data.updated_at.trim()
        ? data.updated_at.trim()
        : undefined;

  const createdAt =
    typeof data.createdAt === "string" && data.createdAt.trim()
      ? data.createdAt.trim()
      : typeof data.created_at === "string" && data.created_at.trim()
        ? data.created_at.trim()
        : undefined;

  return {
    id: typeof data.id === "string" ? data.id : undefined,
    platformFee,
    currency,
    createdAt,
    updatedAt,
  };
}
export interface AdminDashboardMetrics {
  totalSellers: number;
  activeSellers: number;
  pendingSellers: number;
  disabledSellers: number;
  totalShops: number;
  activeShops: number;
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  platformRevenue: number;
  gmv: number;
  platformFeeRate: number;
}

export const adminService = {
  async getDashboardMetrics(): Promise<ApiResponse<AdminDashboardMetrics>> {
    throw new ApiNotAvailableError(
      "ADMIN_METRICS",
      ENDPOINTS.ADMIN_METRICS.method,
      ENDPOINTS.ADMIN_METRICS.path,
      "Platform-wide order, GMV, and revenue analytics endpoint is not yet exposed in the backend API.",
    );
  },

  async getPlatformSettings(): Promise<ApiResponse<PlatformSettings>> {
    const res = await apiClient.get<ApiResponse<unknown> | unknown>(
      ENDPOINTS.PLATFORM_SETTINGS.path,
    );
    const rec =
      res && typeof res === "object" ? (res as Record<string, unknown>) : {};
    return {
      success: typeof rec.success === "boolean" ? rec.success : true,
      statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
      message:
        typeof rec.message === "string" && rec.message.trim()
          ? rec.message.trim()
          : "Platform settings retrieved successfully.",
      data: normalizePlatformSettings(res),
      timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
    };
  },

  async updatePlatformFee(
    dto: UpdatePlatformFeeDto,
  ): Promise<ApiResponse<PlatformSettings>> {
    const res = await apiClient.patch<ApiResponse<unknown> | unknown>(
      ENDPOINTS.PLATFORM_SETTINGS_UPDATE_FEE.path,
      { platformFee: dto.platformFee },
    );
    const rec =
      res && typeof res === "object" ? (res as Record<string, unknown>) : {};
    return {
      success: typeof rec.success === "boolean" ? rec.success : true,
      statusCode: typeof rec.statusCode === "number" ? rec.statusCode : 200,
      message:
        typeof rec.message === "string" && rec.message.trim()
          ? rec.message.trim()
          : "Platform fee updated successfully.",
      data: normalizePlatformSettings(res),
      timestamp: typeof rec.timestamp === "string" ? rec.timestamp : undefined,
    };
  },
  async getAuditLogs(): Promise<ApiResponse<AuditLog[]>> {
    throw new ApiNotAvailableError(
      "AUDIT_LOGS",
      ENDPOINTS.AUDIT_LOGS.method,
      ENDPOINTS.AUDIT_LOGS.path,
      "Security audit log stream endpoint is not yet published.",
    );
  },

  async getSellersPaginated(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: "PENDING" | "APPROVED" | "DISABLED" | "REJECTED" | "REMOVED";
    sortBy?:
      | "seller.created_at"
      | "seller.business_name"
      | "seller.business_email"
      | "seller.status";
    sortOrder?: "ASC" | "DESC";
  }): Promise<ApiResponse<Seller[]>> {
    const qp = new URLSearchParams();
    qp.set("page", String(params?.page || 1));
    qp.set("limit", String(params?.limit || 10));
    if (params?.search?.trim()) qp.set("search", params.search.trim());
    if (params?.status) qp.set("status", params.status);
    qp.set("sortBy", params?.sortBy || "seller.created_at");
    qp.set("sortOrder", params?.sortOrder || "DESC");

    return apiClient.get<ApiResponse<Seller[]>>(
      `${ENDPOINTS.ADMIN_SELLERS.path}?${qp.toString()}`,
    );
  },

  async getSellerDetails(sellerId: string): Promise<ApiResponse<Seller>> {
    if (!ENDPOINTS.ADMIN_SELLER_DETAIL.available) {
      throw new ApiNotAvailableError(
        "ADMIN_SELLER_DETAIL",
        ENDPOINTS.ADMIN_SELLER_DETAIL.method,
        ENDPOINTS.ADMIN_SELLER_DETAIL.path,
      );
    }
    const res = await apiClient.get<ApiResponse<Seller> | Seller>(
      `/admin/sellers/${encodeURIComponent(sellerId)}`,
    );
    if (res && typeof res === "object" && "data" in res && res.data) {
      return res as ApiResponse<Seller>;
    }
    return {
      success: true,
      statusCode: 200,
      message: "Seller details retrieved successfully.",
      data: res as Seller,
    };
  },

  async approveSeller(sellerId: string): Promise<ApiResponse<unknown>> {
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/${encodeURIComponent(sellerId)}/approve`,
    );
  },

  async rejectSeller(
    sellerId: string,
    reason: string,
  ): Promise<ApiResponse<unknown>> {
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/${encodeURIComponent(sellerId)}/reject`,
      { reason: reason.trim() },
    );
  },

  async disableSeller(
    sellerId: string,
    reason: string,
  ): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_SELLER_DISABLE.available) {
      throw new ApiNotAvailableError(
        "ADMIN_SELLER_DISABLE",
        ENDPOINTS.ADMIN_SELLER_DISABLE.method,
        ENDPOINTS.ADMIN_SELLER_DISABLE.path,
      );
    }
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/sellers/${encodeURIComponent(sellerId)}/disable`,
      { reason: reason.trim() },
    );
  },

  async enableSeller(
    sellerId: string,
    reason?: string,
  ): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_SELLER_ENABLE.available) {
      throw new ApiNotAvailableError(
        "ADMIN_SELLER_ENABLE",
        ENDPOINTS.ADMIN_SELLER_ENABLE.method,
        ENDPOINTS.ADMIN_SELLER_ENABLE.path,
      );
    }
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/sellers/${encodeURIComponent(sellerId)}/enable`,
      reason?.trim() ? { reason: reason.trim() } : {},
    );
  },

  async removeSeller(
    sellerId: string,
    reason: string,
  ): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_SELLER_REMOVE.available) {
      throw new ApiNotAvailableError(
        "ADMIN_SELLER_REMOVE",
        ENDPOINTS.ADMIN_SELLER_REMOVE.method,
        ENDPOINTS.ADMIN_SELLER_REMOVE.path,
      );
    }
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/sellers/${encodeURIComponent(sellerId)}/remove`,
      { reason: reason.trim() },
    );
  },

  async getShopsPaginated(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: ShopStatus;
    sortBy?: "shop.created_at" | "shop.name" | "shop.status";
    sortOrder?: "ASC" | "DESC";
  }): Promise<ApiResponse<AdminShopRecord[]>> {
    const qp = new URLSearchParams();
    qp.set("page", String(params?.page || 1));
    qp.set("limit", String(params?.limit || 10));
    if (params?.search?.trim()) qp.set("search", params.search.trim());
    if (params?.status) qp.set("status", params.status);
    qp.set("sortBy", params?.sortBy || "shop.created_at");
    qp.set("sortOrder", params?.sortOrder || "DESC");

    return apiClient.get<ApiResponse<AdminShopRecord[]>>(
      `${ENDPOINTS.ADMIN_SHOPS.path}?${qp.toString()}`,
    );
  },

  async getAdminShopDetails(
    shopId: string,
  ): Promise<ApiResponse<AdminShopRecord>> {
    return apiClient.get<ApiResponse<AdminShopRecord>>(
      `/admin/shops/${encodeURIComponent(shopId)}`,
    );
  },

  async updateAdminShopStatus(
    shopId: string,
    status: ShopStatus,
  ): Promise<ApiResponse<AdminShopRecord>> {
    return apiClient.patch<ApiResponse<AdminShopRecord>>(
      `/admin/shops/${encodeURIComponent(shopId)}/status`,
      { status },
    );
  },

  async getCustomersPaginated(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: CustomerAccountStatus;
    sortBy?:
      | "user.created_at"
      | "user.name"
      | "user.email"
      | "user.status"
      | "user.last_login_at";
    sortOrder?: "ASC" | "DESC";
  }): Promise<ApiResponse<AdminCustomerListItem[]>> {
    if (!ENDPOINTS.ADMIN_CUSTOMERS.available) {
      throw new ApiNotAvailableError(
        "ADMIN_CUSTOMERS",
        ENDPOINTS.ADMIN_CUSTOMERS.method,
        ENDPOINTS.ADMIN_CUSTOMERS.path,
      );
    }
    const qp = new URLSearchParams();
    qp.set("page", String(params?.page || 1));
    qp.set("limit", String(params?.limit || 10));
    if (params?.search?.trim()) qp.set("search", params.search.trim());
    if (params?.status) qp.set("status", params.status);
    qp.set("sortBy", params?.sortBy || "user.created_at");
    qp.set("sortOrder", params?.sortOrder || "DESC");

    return apiClient.get<ApiResponse<AdminCustomerListItem[]>>(
      `${ENDPOINTS.ADMIN_CUSTOMERS.path}?${qp.toString()}`,
    );
  },

  async getCustomerDetails(
    customerId: string,
  ): Promise<ApiResponse<AdminCustomerDetail>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_DETAIL.available) {
      throw new ApiNotAvailableError(
        "ADMIN_CUSTOMER_DETAIL",
        ENDPOINTS.ADMIN_CUSTOMER_DETAIL.method,
        ENDPOINTS.ADMIN_CUSTOMER_DETAIL.path,
      );
    }
    const res = await apiClient.get<
      ApiResponse<AdminCustomerDetail> | AdminCustomerDetail
    >(`/admin/customers/${encodeURIComponent(customerId)}`);
    if (res && typeof res === "object" && "data" in res && res.data) {
      return res as ApiResponse<AdminCustomerDetail>;
    }
    return {
      success: true,
      statusCode: 200,
      message: "Customer details retrieved successfully.",
      data: res as AdminCustomerDetail,
    };
  },

  async updateCustomerStatus(
    customerId: string,
    status: CustomerAccountStatus,
    reason?: string,
  ): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_STATUS.available) {
      throw new ApiNotAvailableError(
        "ADMIN_CUSTOMER_STATUS",
        ENDPOINTS.ADMIN_CUSTOMER_STATUS.method,
        ENDPOINTS.ADMIN_CUSTOMER_STATUS.path,
      );
    }

    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/customers/${encodeURIComponent(customerId)}/status`,
      {
        status,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      },
    );
  },

  async updateCustomerAvatar(
    customerId: string,
    file: File,
  ): Promise<ApiResponse<{ customer_id?: string; profile_pic?: string }>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_AVATAR_UPDATE.available) {
      throw new ApiNotAvailableError(
        "ADMIN_CUSTOMER_AVATAR_UPDATE",
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_UPDATE.method,
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_UPDATE.path,
      );
    }
    const validationError = validateAvatarFile(file);
    if (validationError) {
      throw new Error(validationError);
    }
    const formData = new FormData();
    formData.append("file", file);

    return apiClient.patch<
      ApiResponse<{ customer_id?: string; profile_pic?: string }>
    >(`/admin/customers/${encodeURIComponent(customerId)}/avatar`, formData);
  },

  async removeCustomerAvatar(
    customerId: string,
  ): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_AVATAR_DELETE.available) {
      throw new ApiNotAvailableError(
        "ADMIN_CUSTOMER_AVATAR_DELETE",
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_DELETE.method,
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_DELETE.path,
      );
    }
    return apiClient.delete<ApiResponse<unknown>>(
      `/admin/customers/${encodeURIComponent(customerId)}/avatar`,
    );
  },
};
