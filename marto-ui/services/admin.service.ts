import { apiClient } from '@/lib/api-client';
import { ENDPOINTS } from '@/lib/api/endpoints';
import { ApiNotAvailableError } from '@/lib/api/errors';
import { extractShopImages } from '@/lib/utils';
import { validateAvatarFile } from '@/services/user.service';
import {
  PlatformSettings,
  UpdatePlatformFeeDto,
  PlatformFeeStatus,
  PlatformFeeSellerRelation,
  PlatformFeeTransaction,
  PlatformFeeQueryParams,
  PaginationMeta,
  AuditLog,
  ApiResponse,
  ShopStatus,
  AdminShopRecord,
  Seller,
  CustomerAccountStatus,
  UpdateCustomerStatusDto,
  AdminCustomerListItem,
  AdminCustomerDetail,
} from '@/types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function normalizeAdminShopRecord(raw: unknown): AdminShopRecord {
  const outer = asRecord(raw);
  const nestedData = asRecord(outer.data);
  const rec = asRecord(outer.shop || nestedData.shop || outer.data || outer);
  const { logoUrl, coverImageUrl } = extractShopImages(rec);
  const rawShopCat =
    (rec.shopCategory && typeof rec.shopCategory === 'object'
      ? asRecord(rec.shopCategory)
      : null) ||
    (rec.shop_category && typeof rec.shop_category === 'object'
      ? asRecord(rec.shop_category)
      : null);
  const rawCount = rec.productCount ?? rec.product_count ?? rec.products_count;
  const parsedCount =
    rawCount !== undefined && rawCount !== null && rawCount !== '' ? Number(rawCount) : NaN;

  return {
    ...(rec as unknown as AdminShopRecord),
    id: String(rec.id || ''),
    name: typeof rec.name === 'string' ? rec.name : '',
    logo: logoUrl,
    logo_url: logoUrl ?? null,
    logoUrl: logoUrl ?? null,
    cover_image: coverImageUrl,
    cover_image_url: coverImageUrl ?? null,
    coverImageUrl: coverImageUrl ?? null,
    is_featured:
      typeof rec.is_featured === 'boolean'
        ? rec.is_featured
        : typeof rec.isFeatured === 'boolean'
        ? rec.isFeatured
        : false,
    productCount:
      Number.isFinite(parsedCount) && parsedCount >= 0 ? Math.floor(parsedCount) : undefined,
    ...(rawShopCat
      ? {
          shopCategory: {
            id: String(rawShopCat.id || ''),
            name: typeof rawShopCat.name === 'string' ? rawShopCat.name : '',
            ...(typeof rawShopCat.slug === 'string' ? { slug: rawShopCat.slug } : {}),
          },
        }
      : {}),
    status: (typeof rec.status === 'string' ? rec.status : 'ACTIVE') as ShopStatus,
    created_at:
      typeof rec.created_at === 'string'
        ? rec.created_at
        : typeof rec.createdAt === 'string'
        ? rec.createdAt
        : new Date().toISOString(),
  };
}

function normalizeAdminSellerRecord(raw: unknown): Seller {
  const rec = asRecord(raw);
  const rawShops = Array.isArray(rec.shops) ? rec.shops : undefined;
  const normalizedShops = rawShops?.map((shopItem) => {
    const s = asRecord(shopItem);
    const { logoUrl, coverImageUrl } = extractShopImages(s);
    return {
      ...(s as unknown as NonNullable<Seller['shops']>[number]),
      id: String(s.id || ''),
      name: typeof s.name === 'string' ? s.name : '',
      logo: logoUrl ?? null,
      logo_url: logoUrl ?? null,
      logoUrl: logoUrl ?? null,
      cover_image: coverImageUrl ?? null,
      cover_image_url: coverImageUrl ?? null,
      coverImageUrl: coverImageUrl ?? null,
      status: typeof s.status === 'string' ? s.status : 'ACTIVE',
    };
  });

  return {
    ...(rec as unknown as Seller),
    ...(normalizedShops ? { shops: normalizedShops } : {}),
  };
}

function normalizePlatformFeeStatus(raw: unknown): PlatformFeeStatus {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : 'PENDING';
  if (s === 'COLLECTED' || s === 'SETTLED' || s === 'WAIVED' || s === 'PENDING') {
    return s;
  }
  return 'PENDING';
}

function normalizePlatformFeeTransaction(raw: unknown): PlatformFeeTransaction {
  const outer = asRecord(raw);
  const nestedData = asRecord(outer.data);
  const rec = asRecord(
    outer.platformFee ||
      nestedData.platformFee ||
      outer.transaction ||
      nestedData.transaction ||
      outer.data ||
      outer
  );

  const sellerRaw = rec.seller && typeof rec.seller === 'object' ? asRecord(rec.seller) : null;
  const sellerUserRaw =
    sellerRaw?.user && typeof sellerRaw.user === 'object' ? asRecord(sellerRaw.user) : null;
  const orderRaw = rec.order && typeof rec.order === 'object' ? asRecord(rec.order) : {};
  const shopRaw = rec.shop && typeof rec.shop === 'object' ? asRecord(rec.shop) : {};

  const seller: PlatformFeeSellerRelation | null = sellerRaw
    ? {
        id: String(sellerRaw.id || rec.sellerId || rec.seller_id || ''),
        userId:
          typeof sellerRaw.user_id === 'string'
            ? sellerRaw.user_id
            : typeof sellerRaw.userId === 'string'
            ? sellerRaw.userId
            : undefined,
        name:
          (typeof sellerUserRaw?.name === 'string' && sellerUserRaw.name) ||
          (typeof sellerRaw.name === 'string' && sellerRaw.name) ||
          undefined,
        businessName:
          (typeof sellerRaw.business_name === 'string' && sellerRaw.business_name) ||
          (typeof sellerRaw.businessName === 'string' && sellerRaw.businessName) ||
          undefined,
        business_name:
          typeof sellerRaw.business_name === 'string' ? sellerRaw.business_name : undefined,
        businessEmail:
          (typeof sellerRaw.business_email === 'string' && sellerRaw.business_email) ||
          (typeof sellerRaw.businessEmail === 'string' && sellerRaw.businessEmail) ||
          (typeof sellerUserRaw?.email === 'string' && sellerUserRaw.email) ||
          undefined,
        business_email:
          typeof sellerRaw.business_email === 'string' ? sellerRaw.business_email : undefined,
        businessPhone:
          (typeof sellerRaw.business_phone === 'string' && sellerRaw.business_phone) ||
          (typeof sellerRaw.businessPhone === 'string' && sellerRaw.businessPhone) ||
          undefined,
        business_phone:
          typeof sellerRaw.business_phone === 'string' ? sellerRaw.business_phone : undefined,
        city: typeof sellerRaw.city === 'string' ? sellerRaw.city : undefined,
        status: typeof sellerRaw.status === 'string' ? sellerRaw.status : undefined,
        user: sellerUserRaw
          ? {
              id: typeof sellerUserRaw.id === 'string' ? sellerUserRaw.id : undefined,
              name: typeof sellerUserRaw.name === 'string' ? sellerUserRaw.name : undefined,
              email: typeof sellerUserRaw.email === 'string' ? sellerUserRaw.email : undefined,
              phone:
                typeof sellerUserRaw.phone === 'string' ? sellerUserRaw.phone : null,
            }
          : undefined,
      }
    : null;

  const rawAmount =
    rec.amount ?? rec.fee_amount ?? rec.feeAmount ?? rec.platform_fee ?? rec.platformFee ?? 0;
  const parsedAmount = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);

  const reference =
    (typeof rec.reference === 'string' && rec.reference.trim()) ||
    (typeof rec.transaction_reference === 'string' && rec.transaction_reference.trim()) ||
    (typeof rec.transactionReference === 'string' && rec.transactionReference.trim()) ||
    (typeof rec.transaction_id === 'string' && rec.transaction_id.trim()) ||
    (typeof rec.transactionId === 'string' && rec.transactionId.trim()) ||
    undefined;

  const orderId =
    (typeof rec.order_id === 'string' && rec.order_id.trim()) ||
    (typeof rec.orderId === 'string' && rec.orderId.trim()) ||
    (typeof orderRaw.id === 'string' && orderRaw.id.trim()) ||
    undefined;

  const orderNumber =
    (typeof rec.order_number === 'string' && rec.order_number.trim()) ||
    (typeof rec.orderNumber === 'string' && rec.orderNumber.trim()) ||
    (typeof orderRaw.order_number === 'string' && orderRaw.order_number.trim()) ||
    (typeof orderRaw.orderNumber === 'string' && orderRaw.orderNumber.trim()) ||
    undefined;

  return {
    id: String(rec.id || ''),
    reference,
    transactionId:
      (typeof rec.transaction_id === 'string' && rec.transaction_id) ||
      (typeof rec.transactionId === 'string' && rec.transactionId) ||
      undefined,
    orderId,
    orderNumber,
    sellerId:
      (typeof rec.seller_id === 'string' && rec.seller_id) ||
      (typeof rec.sellerId === 'string' && rec.sellerId) ||
      seller?.id ||
      undefined,
    seller,
    shopId:
      (typeof rec.shop_id === 'string' && rec.shop_id) ||
      (typeof rec.shopId === 'string' && rec.shopId) ||
      (typeof shopRaw.id === 'string' && shopRaw.id) ||
      undefined,
    shopName:
      (typeof rec.shop_name === 'string' && rec.shop_name) ||
      (typeof rec.shopName === 'string' && rec.shopName) ||
      (typeof shopRaw.name === 'string' && shopRaw.name) ||
      undefined,
    amount: Number.isFinite(parsedAmount) ? parsedAmount : 0,
    currency:
      typeof rec.currency === 'string' && rec.currency.trim()
        ? rec.currency.trim().toUpperCase()
        : 'PKR',
    status: normalizePlatformFeeStatus(rec.status),
    notes:
      (typeof rec.notes === 'string' && rec.notes) ||
      (typeof rec.note === 'string' && rec.note) ||
      undefined,
    description: typeof rec.description === 'string' ? rec.description : undefined,
    collectedAt:
      typeof rec.collected_at === 'string'
        ? rec.collected_at
        : typeof rec.collectedAt === 'string'
        ? rec.collectedAt
        : null,
    settledAt:
      typeof rec.settled_at === 'string'
        ? rec.settled_at
        : typeof rec.settledAt === 'string'
        ? rec.settledAt
        : null,
    waivedAt:
      typeof rec.waived_at === 'string'
        ? rec.waived_at
        : typeof rec.waivedAt === 'string'
        ? rec.waivedAt
        : null,
    created_at:
      typeof rec.created_at === 'string'
        ? rec.created_at
        : typeof rec.createdAt === 'string'
        ? rec.createdAt
        : undefined,
    updated_at:
      typeof rec.updated_at === 'string'
        ? rec.updated_at
        : typeof rec.updatedAt === 'string'
        ? rec.updatedAt
        : undefined,
  };
}

function extractFeeItems(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  const r = asRecord(response);
  if (Array.isArray(r.data)) return r.data;
  if (Array.isArray(r.items)) return r.items;
  if (Array.isArray(r.platformFees)) return r.platformFees;
  const nested = asRecord(r.data);
  if (Array.isArray(nested.items)) return nested.items;
  if (Array.isArray(nested.transactions)) return nested.transactions;
  if (Array.isArray(nested.platformFees)) return nested.platformFees;
  return [];
}

function extractFeePaginationMeta(response: unknown): PaginationMeta | undefined {
  const r = asRecord(response);
  const nested = asRecord(r.data);
  const rawMeta =
    (r.meta && typeof r.meta === 'object' ? asRecord(r.meta) : null) ||
    (nested.meta && typeof nested.meta === 'object' ? asRecord(nested.meta) : null) ||
    (r.pagination && typeof r.pagination === 'object' ? asRecord(r.pagination) : null);

  if (!rawMeta) return undefined;

  return {
    total: typeof rawMeta.total === 'number' ? rawMeta.total : undefined,
    page: typeof rawMeta.page === 'number' ? rawMeta.page : undefined,
    limit: typeof rawMeta.limit === 'number' ? rawMeta.limit : undefined,
    totalPages: typeof rawMeta.totalPages === 'number' ? rawMeta.totalPages : undefined,
    hasNextPage:
      typeof rawMeta.hasNextPage === 'boolean' ? rawMeta.hasNextPage : undefined,
    hasPreviousPage:
      typeof rawMeta.hasPreviousPage === 'boolean' ? rawMeta.hasPreviousPage : undefined,
  };
}

function normalizePlatformSettings(raw: unknown): PlatformSettings {
  const outer = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const data =
    outer.data && typeof outer.data === 'object'
      ? (outer.data as Record<string, unknown>)
      : outer;

  const rawFee = data.platformFee ?? data.platform_fee;
  const parsedFee = typeof rawFee === 'number' ? rawFee : Number(rawFee);
  const platformFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 10;

  const currency =
    typeof data.currency === 'string' && data.currency.trim()
      ? data.currency.trim().toUpperCase()
      : 'PKR';

  const updatedAt =
    typeof data.updatedAt === 'string' && data.updatedAt.trim()
      ? data.updatedAt.trim()
      : typeof data.updated_at === 'string' && data.updated_at.trim()
      ? data.updated_at.trim()
      : undefined;

  const createdAt =
    typeof data.createdAt === 'string' && data.createdAt.trim()
      ? data.createdAt.trim()
      : typeof data.created_at === 'string' && data.created_at.trim()
      ? data.created_at.trim()
      : undefined;

  return {
    id: typeof data.id === 'string' ? data.id : undefined,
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
      'ADMIN_METRICS',
      ENDPOINTS.ADMIN_METRICS.method,
      ENDPOINTS.ADMIN_METRICS.path,
      'Platform-wide order, GMV, and revenue analytics endpoint is not yet exposed in the backend API.'
    );
  },

  async getPlatformSettings(): Promise<ApiResponse<PlatformSettings>> {
    const res = await apiClient.get<ApiResponse<unknown> | unknown>(
      ENDPOINTS.PLATFORM_SETTINGS.path
    );
    const rec = res && typeof res === 'object' ? (res as Record<string, unknown>) : {};
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Platform settings retrieved successfully.',
      data: normalizePlatformSettings(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },

  async updatePlatformFee(
    dto: UpdatePlatformFeeDto
  ): Promise<ApiResponse<PlatformSettings>> {
    const res = await apiClient.patch<ApiResponse<unknown> | unknown>(
      ENDPOINTS.PLATFORM_SETTINGS_UPDATE_FEE.path,
      { platformFee: dto.platformFee }
    );
    const rec = res && typeof res === 'object' ? (res as Record<string, unknown>) : {};
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Platform fee updated successfully.',
      data: normalizePlatformSettings(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },

  async getPlatformFees(
    params: PlatformFeeQueryParams = {}
  ): Promise<ApiResponse<PlatformFeeTransaction[]>> {
    const qp = new URLSearchParams();
    qp.set('page', String(params.page && params.page >= 1 ? params.page : 1));
    const safeLimit = params.limit ? Math.min(100, Math.max(1, params.limit)) : 10;
    qp.set('limit', String(safeLimit));
    if (params.status) qp.set('status', params.status);
    if (params.sellerId?.trim()) qp.set('sellerId', params.sellerId.trim());
    if (params.startDate?.trim()) qp.set('startDate', params.startDate.trim());
    if (params.endDate?.trim()) qp.set('endDate', params.endDate.trim());

    const res = await apiClient.get<ApiResponse<unknown[]> | unknown>(
      `${ENDPOINTS.PLATFORM_FEES.path}?${qp.toString()}`
    );
    const rec = asRecord(res);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Platform fee transactions retrieved successfully.',
      data: extractFeeItems(res).map(normalizePlatformFeeTransaction),
      meta: extractFeePaginationMeta(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },

  async getPlatformFeeById(id: string): Promise<ApiResponse<PlatformFeeTransaction>> {
    const res = await apiClient.get<ApiResponse<unknown> | unknown>(
      `/platform-fees/${encodeURIComponent(id)}`
    );
    const rec = asRecord(res);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Platform fee transaction details retrieved successfully.',
      data: normalizePlatformFeeTransaction(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },

  async getAuditLogs(): Promise<ApiResponse<AuditLog[]>> {
    throw new ApiNotAvailableError(
      'AUDIT_LOGS',
      ENDPOINTS.AUDIT_LOGS.method,
      ENDPOINTS.AUDIT_LOGS.path,
      'Security audit log stream endpoint is not yet published.'
    );
  },

  async getSellersPaginated(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: 'PENDING' | 'APPROVED' | 'DISABLED' | 'REJECTED' | 'REMOVED';
    sortBy?:
      | 'seller.created_at'
      | 'seller.business_name'
      | 'seller.business_email'
      | 'seller.status';
    sortOrder?: 'ASC' | 'DESC';
  }): Promise<ApiResponse<Seller[]>> {
    const qp = new URLSearchParams();
    qp.set('page', String(params?.page || 1));
    qp.set('limit', String(params?.limit || 10));
    if (params?.search?.trim()) qp.set('search', params.search.trim());
    if (params?.status) qp.set('status', params.status);
    qp.set('sortBy', params?.sortBy || 'seller.created_at');
    qp.set('sortOrder', params?.sortOrder || 'DESC');

    const res = await apiClient.get<ApiResponse<Seller[]>>(
      `${ENDPOINTS.ADMIN_SELLERS.path}?${qp.toString()}`
    );
    return {
      ...res,
      data: Array.isArray(res?.data) ? res.data.map(normalizeAdminSellerRecord) : [],
    };
  },

  async getSellerDetails(sellerId: string): Promise<ApiResponse<Seller>> {
    if (!ENDPOINTS.ADMIN_SELLER_DETAIL.available) {
      throw new ApiNotAvailableError(
        'ADMIN_SELLER_DETAIL',
        ENDPOINTS.ADMIN_SELLER_DETAIL.method,
        ENDPOINTS.ADMIN_SELLER_DETAIL.path
      );
    }
    const res = await apiClient.get<ApiResponse<Seller> | Seller>(
      `/admin/sellers/${encodeURIComponent(sellerId)}`
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      const apiRes = res as ApiResponse<Seller>;
      return {
        ...apiRes,
        data: normalizeAdminSellerRecord(apiRes.data),
      };
    }
    return {
      success: true,
      statusCode: 200,
      message: 'Seller details retrieved successfully.',
      data: normalizeAdminSellerRecord(res),
    };
  },

  async approveSeller(sellerId: string): Promise<ApiResponse<unknown>> {
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/${encodeURIComponent(sellerId)}/approve`
    );
  },

  async rejectSeller(sellerId: string, reason: string): Promise<ApiResponse<unknown>> {
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/${encodeURIComponent(sellerId)}/reject`,
      { reason: reason.trim() }
    );
  },

  async disableSeller(sellerId: string, reason: string): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_SELLER_DISABLE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_SELLER_DISABLE',
        ENDPOINTS.ADMIN_SELLER_DISABLE.method,
        ENDPOINTS.ADMIN_SELLER_DISABLE.path
      );
    }
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/sellers/${encodeURIComponent(sellerId)}/disable`,
      { reason: reason.trim() }
    );
  },

  async enableSeller(sellerId: string, reason?: string): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_SELLER_ENABLE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_SELLER_ENABLE',
        ENDPOINTS.ADMIN_SELLER_ENABLE.method,
        ENDPOINTS.ADMIN_SELLER_ENABLE.path
      );
    }
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/sellers/${encodeURIComponent(sellerId)}/enable`,
      reason?.trim() ? { reason: reason.trim() } : {}
    );
  },

  async removeSeller(sellerId: string, reason: string): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_SELLER_REMOVE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_SELLER_REMOVE',
        ENDPOINTS.ADMIN_SELLER_REMOVE.method,
        ENDPOINTS.ADMIN_SELLER_REMOVE.path
      );
    }
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/sellers/${encodeURIComponent(sellerId)}/remove`,
      { reason: reason.trim() }
    );
  },

  async getShopsPaginated(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: ShopStatus;
    sortBy?: 'shop.created_at' | 'shop.name' | 'shop.status';
    sortOrder?: 'ASC' | 'DESC';
  }): Promise<ApiResponse<AdminShopRecord[]>> {
    const qp = new URLSearchParams();
    qp.set('page', String(params?.page || 1));
    qp.set('limit', String(params?.limit || 10));
    if (params?.search?.trim()) qp.set('search', params.search.trim());
    if (params?.status) qp.set('status', params.status);
    qp.set('sortBy', params?.sortBy || 'shop.created_at');
    qp.set('sortOrder', params?.sortOrder || 'DESC');

    const res = await apiClient.get<ApiResponse<AdminShopRecord[]>>(
      `${ENDPOINTS.ADMIN_SHOPS.path}?${qp.toString()}`
    );
    return {
      ...res,
      data: Array.isArray(res?.data) ? res.data.map(normalizeAdminShopRecord) : [],
    };
  },

  async getAdminShopDetails(shopId: string): Promise<ApiResponse<AdminShopRecord>> {
    const res = await apiClient.get<ApiResponse<AdminShopRecord> | AdminShopRecord>(
      `/admin/shops/${encodeURIComponent(shopId)}`
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      const apiRes = res as ApiResponse<AdminShopRecord>;
      return {
        ...apiRes,
        data: normalizeAdminShopRecord(apiRes.data),
      };
    }
    return {
      success: true,
      statusCode: 200,
      message: 'Shop details retrieved successfully.',
      data: normalizeAdminShopRecord(res),
    };
  },

  async updateAdminShopStatus(
    shopId: string,
    status: ShopStatus
  ): Promise<ApiResponse<AdminShopRecord>> {
    const res = await apiClient.patch<ApiResponse<AdminShopRecord>>(
      `/admin/shops/${encodeURIComponent(shopId)}/status`,
      { status }
    );
    return {
      ...res,
      data: res?.data ? normalizeAdminShopRecord(res.data) : res?.data,
    };
  },

  async updateStorefrontFeatured(
    shopId: string,
    is_featured: boolean
  ): Promise<ApiResponse<AdminShopRecord>> {
    const res = await apiClient.patch<ApiResponse<AdminShopRecord>>(
      `/admin/storefronts/${encodeURIComponent(shopId)}/featured`,
      { is_featured }
    );
    return {
      ...res,
      data: res?.data ? normalizeAdminShopRecord(res.data) : res?.data,
    };
  },

  async getCustomersPaginated(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: CustomerAccountStatus;
    sortBy?:
      | 'user.created_at'
      | 'user.name'
      | 'user.email'
      | 'user.status'
      | 'user.last_login_at';
    sortOrder?: 'ASC' | 'DESC';
  }): Promise<ApiResponse<AdminCustomerListItem[]>> {
    if (!ENDPOINTS.ADMIN_CUSTOMERS.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CUSTOMERS',
        ENDPOINTS.ADMIN_CUSTOMERS.method,
        ENDPOINTS.ADMIN_CUSTOMERS.path
      );
    }
    const qp = new URLSearchParams();
    qp.set('page', String(params?.page || 1));
    qp.set('limit', String(params?.limit || 10));
    if (params?.search?.trim()) qp.set('search', params.search.trim());
    if (params?.status) qp.set('status', params.status);
    qp.set('sortBy', params?.sortBy || 'user.created_at');
    qp.set('sortOrder', params?.sortOrder || 'DESC');

    return apiClient.get<ApiResponse<AdminCustomerListItem[]>>(
      `${ENDPOINTS.ADMIN_CUSTOMERS.path}?${qp.toString()}`
    );
  },

  async getCustomerDetails(customerId: string): Promise<ApiResponse<AdminCustomerDetail>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_DETAIL.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CUSTOMER_DETAIL',
        ENDPOINTS.ADMIN_CUSTOMER_DETAIL.method,
        ENDPOINTS.ADMIN_CUSTOMER_DETAIL.path
      );
    }
    const res = await apiClient.get<ApiResponse<AdminCustomerDetail> | AdminCustomerDetail>(
      `/admin/customers/${encodeURIComponent(customerId)}`
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res as ApiResponse<AdminCustomerDetail>;
    }
    return {
      success: true,
      statusCode: 200,
      message: 'Customer details retrieved successfully.',
      data: res as AdminCustomerDetail,
    };
  },

  async updateCustomerStatus(
    customerId: string,
    payload: CustomerAccountStatus | UpdateCustomerStatusDto
  ): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_STATUS.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CUSTOMER_STATUS',
        ENDPOINTS.ADMIN_CUSTOMER_STATUS.method,
        ENDPOINTS.ADMIN_CUSTOMER_STATUS.path
      );
    }
    const body: UpdateCustomerStatusDto =
      typeof payload === 'string'
        ? { status: payload }
        : {
            status: payload.status,
            ...(payload.reason?.trim() ? { reason: payload.reason.trim() } : {}),
          };
    return apiClient.patch<ApiResponse<unknown>>(
      `/admin/customers/${encodeURIComponent(customerId)}/status`,
      body
    );
  },

  async updateCustomerAvatar(
    customerId: string,
    file: File
  ): Promise<ApiResponse<{ customer_id?: string; profile_pic?: string }>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_AVATAR_UPDATE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CUSTOMER_AVATAR_UPDATE',
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_UPDATE.method,
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_UPDATE.path
      );
    }
    const validationError = validateAvatarFile(file);
    if (validationError) {
      throw new Error(validationError);
    }
    const formData = new FormData();
    formData.append('file', file);

    return apiClient.patch<ApiResponse<{ customer_id?: string; profile_pic?: string }>>(
      `/admin/customers/${encodeURIComponent(customerId)}/avatar`,
      formData
    );
  },

  async removeCustomerAvatar(customerId: string): Promise<ApiResponse<unknown>> {
    if (!ENDPOINTS.ADMIN_CUSTOMER_AVATAR_DELETE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CUSTOMER_AVATAR_DELETE',
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_DELETE.method,
        ENDPOINTS.ADMIN_CUSTOMER_AVATAR_DELETE.path
      );
    }
    return apiClient.delete<ApiResponse<unknown>>(
      `/admin/customers/${encodeURIComponent(customerId)}/avatar`
    );
  },
};
