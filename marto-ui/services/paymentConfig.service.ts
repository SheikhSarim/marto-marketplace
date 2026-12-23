import { apiClient } from '@/lib/api-client';
import { ENDPOINTS } from '@/lib/api/endpoints';
import {
  AdminPaymentConfig,
  ApiResponse,
  AvailablePaymentMethodsResponse,
  PaymentMethodConfig,
  UpdatePaymentConfigDto,
} from '@/types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function normalizeAdminPaymentConfig(raw: unknown): AdminPaymentConfig {
  const outer = asRecord(raw);
  const data = outer.data && typeof outer.data === 'object' ? asRecord(outer.data) : outer;

  return {
    codEnabled: Boolean(data.codEnabled),
    onlinePaymentEnabled: Boolean(data.onlinePaymentEnabled),
    dummyPaymentModeEnabled: Boolean(data.dummyPaymentModeEnabled),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

function normalizeAvailablePaymentMethods(raw: unknown): AvailablePaymentMethodsResponse {
  const outer = asRecord(raw);
  const data = outer.data && typeof outer.data === 'object' ? asRecord(outer.data) : outer;
  const rawList = Array.isArray(data.paymentMethods)
    ? data.paymentMethods
    : Array.isArray(outer.paymentMethods)
    ? outer.paymentMethods
    : [];

  const paymentMethods: PaymentMethodConfig[] = rawList
    .map((entry): PaymentMethodConfig | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = asRecord(entry);
      const rawMethod =
        typeof item.method === 'string' ? item.method.trim().toUpperCase() : '';
      if (rawMethod !== 'COD' && rawMethod !== 'ONLINE') return null;

      const rawMode =
        typeof item.mode === 'string' && item.mode.trim()
          ? item.mode.trim().toUpperCase()
          : null;
      if (rawMode === 'DEMO') {
        return { method: rawMethod, mode: 'DEMO' };
      }
      if (item.mode === null) {
        return { method: rawMethod, mode: null };
      }
      return { method: rawMethod };
    })
    .filter((entry): entry is PaymentMethodConfig => entry !== null);

  return { paymentMethods };
}

export const paymentConfigService = {
  async getAvailablePaymentMethods(): Promise<
    ApiResponse<AvailablePaymentMethodsResponse>
  > {
    const res = await apiClient.get<
      ApiResponse<AvailablePaymentMethodsResponse> | AvailablePaymentMethodsResponse | unknown
    >(ENDPOINTS.PUBLIC_PAYMENT_CONFIG.path, {
      skipAuth: true,
      skipRefreshRetry: true,
    });
    const rec = asRecord(res);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Available payment methods retrieved successfully.',
      data: normalizeAvailablePaymentMethods(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },

  /** Backwards-compatible alias for getAvailablePaymentMethods(). */
  async getPublicPaymentMethods(): Promise<ApiResponse<AvailablePaymentMethodsResponse>> {
    return paymentConfigService.getAvailablePaymentMethods();
  },

  async getAdminPaymentConfig(): Promise<ApiResponse<AdminPaymentConfig>> {
    const res = await apiClient.get<ApiResponse<AdminPaymentConfig> | AdminPaymentConfig | unknown>(
      ENDPOINTS.ADMIN_PAYMENT_CONFIG_GET.path
    );
    const rec = asRecord(res);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Payment configuration retrieved successfully.',
      data: normalizeAdminPaymentConfig(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },

  async updateAdminPaymentConfig(
    payload: UpdatePaymentConfigDto
  ): Promise<ApiResponse<AdminPaymentConfig>> {
    const cleanPayload: UpdatePaymentConfigDto = {};
    if (payload.codEnabled !== undefined) {
      cleanPayload.codEnabled = payload.codEnabled;
    }
    if (payload.onlinePaymentEnabled !== undefined) {
      cleanPayload.onlinePaymentEnabled = payload.onlinePaymentEnabled;
    }
    if (payload.dummyPaymentModeEnabled !== undefined) {
      cleanPayload.dummyPaymentModeEnabled = payload.dummyPaymentModeEnabled;
    }

    const res = await apiClient.patch<ApiResponse<AdminPaymentConfig> | AdminPaymentConfig | unknown>(
      ENDPOINTS.ADMIN_PAYMENT_CONFIG_UPDATE.path,
      cleanPayload
    );
    const rec = asRecord(res);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message:
        typeof rec.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : 'Payment configuration updated successfully.',
      data: normalizeAdminPaymentConfig(res),
      timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : undefined,
    };
  },
};
