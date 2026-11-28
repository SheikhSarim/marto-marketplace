import { apiClient } from '@/lib/api-client';
import { ENDPOINTS } from '@/lib/api/endpoints';
import { ApiNotAvailableError } from '@/lib/api/errors';
import { Address, CreateAddressDto, UpdateAddressDto } from '@/types';

function unwrapObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    return obj.data as Record<string, unknown>;
  }
  return obj;
}

export function normalizeAddress(raw: unknown): Address {
  const rec = unwrapObject(raw);
  return {
    id: String(rec.id || ''),
    full_name: String(rec.full_name || rec.fullName || ''),
    phone: String(rec.phone || ''),
    address_line: String(rec.address_line || rec.addressLine || rec.street || ''),
    city: String(rec.city || ''),
    postal_code:
      typeof rec.postal_code === 'string'
        ? rec.postal_code
        : typeof rec.postalCode === 'string'
        ? rec.postalCode
        : null,
    is_default: Boolean(rec.is_default ?? rec.isDefault ?? false),
    created_at: typeof rec.created_at === 'string' ? rec.created_at : undefined,
    updated_at: typeof rec.updated_at === 'string' ? rec.updated_at : undefined,
  };
}

function unwrapAddressList(raw: unknown): { customerId?: string; addresses: Address[] } {
  if (Array.isArray(raw)) {
    return { addresses: raw.map(normalizeAddress) };
  }

  if (!raw || typeof raw !== 'object') {
    return { addresses: [] };
  }

  const outer = raw as Record<string, unknown>;
  const data = outer.data;

  if (Array.isArray(outer.addresses)) {
    return {
      customerId: typeof outer.id === 'string' ? outer.id : undefined,
      addresses: outer.addresses.map(normalizeAddress),
    };
  }

  if (Array.isArray(data)) {
    return { addresses: data.map(normalizeAddress) };
  }

  if (data && typeof data === 'object') {
    const inner = data as Record<string, unknown>;
    if (Array.isArray(inner.addresses)) {
      return {
        customerId: typeof inner.id === 'string' ? inner.id : undefined,
        addresses: inner.addresses.map(normalizeAddress),
      };
    }
  }

  return { addresses: [] };
}

function sanitizeAddressPayload(dto: CreateAddressDto | UpdateAddressDto) {
  const payload: Record<string, unknown> = {};
  if (dto.full_name !== undefined) payload.full_name = dto.full_name.trim();
  if (dto.phone !== undefined) payload.phone = dto.phone.trim();
  if (dto.address_line !== undefined) payload.address_line = dto.address_line.trim();
  if (dto.city !== undefined) payload.city = dto.city.trim();
  if (dto.postal_code !== undefined) {
    const trimmedPostal = dto.postal_code.trim();
    if (trimmedPostal) {
      payload.postal_code = trimmedPostal;
    }
  }
  if (dto.is_default !== undefined) {
    payload.is_default = Boolean(dto.is_default);
  }
  return payload;
}

export const addressService = {
  async getAddresses(): Promise<{ customerId?: string; addresses: Address[]; raw: unknown }> {
    if (!ENDPOINTS.CUSTOMER_ADDRESSES.available) {
      throw new ApiNotAvailableError(
        'CUSTOMER_ADDRESSES',
        ENDPOINTS.CUSTOMER_ADDRESSES.method,
        ENDPOINTS.CUSTOMER_ADDRESSES.path
      );
    }
    const res = await apiClient.get(ENDPOINTS.CUSTOMER_ADDRESSES.path);
    const parsed = unwrapAddressList(res);
    const sorted = [...parsed.addresses].sort(
      (a, b) => Number(b.is_default) - Number(a.is_default)
    );
    return { customerId: parsed.customerId, addresses: sorted, raw: res };
  },

  async getAddressById(id: string): Promise<{ address: Address; raw: unknown }> {
    if (!ENDPOINTS.CUSTOMER_ADDRESS_DETAIL.available) {
      throw new ApiNotAvailableError(
        'CUSTOMER_ADDRESS_DETAIL',
        ENDPOINTS.CUSTOMER_ADDRESS_DETAIL.method,
        ENDPOINTS.CUSTOMER_ADDRESS_DETAIL.path
      );
    }
    const res = await apiClient.get(`/addresses/${encodeURIComponent(id)}`);
    return { address: normalizeAddress(res), raw: res };
  },

  async createAddress(dto: CreateAddressDto): Promise<{ address: Address; raw: unknown }> {
    if (!ENDPOINTS.CUSTOMER_ADDRESS_CREATE.available) {
      throw new ApiNotAvailableError(
        'CUSTOMER_ADDRESS_CREATE',
        ENDPOINTS.CUSTOMER_ADDRESS_CREATE.method,
        ENDPOINTS.CUSTOMER_ADDRESS_CREATE.path
      );
    }
    const res = await apiClient.post(
      ENDPOINTS.CUSTOMER_ADDRESS_CREATE.path,
      sanitizeAddressPayload(dto)
    );
    return { address: normalizeAddress(res), raw: res };
  },

  async updateAddress(
    id: string,
    dto: UpdateAddressDto
  ): Promise<{ address: Address; raw: unknown }> {
    if (!ENDPOINTS.CUSTOMER_ADDRESS_UPDATE.available) {
      throw new ApiNotAvailableError(
        'CUSTOMER_ADDRESS_UPDATE',
        ENDPOINTS.CUSTOMER_ADDRESS_UPDATE.method,
        ENDPOINTS.CUSTOMER_ADDRESS_UPDATE.path
      );
    }
    const res = await apiClient.patch(
      `/addresses/${encodeURIComponent(id)}`,
      sanitizeAddressPayload(dto)
    );
    return { address: normalizeAddress(res), raw: res };
  },

  async deleteAddress(id: string): Promise<unknown> {
    if (!ENDPOINTS.CUSTOMER_ADDRESS_DELETE.available) {
      throw new ApiNotAvailableError(
        'CUSTOMER_ADDRESS_DELETE',
        ENDPOINTS.CUSTOMER_ADDRESS_DELETE.method,
        ENDPOINTS.CUSTOMER_ADDRESS_DELETE.path
      );
    }
    return apiClient.delete(`/addresses/${encodeURIComponent(id)}`);
  },

  async setDefaultAddress(id: string): Promise<{ address: Address; raw: unknown }> {
    if (!ENDPOINTS.CUSTOMER_ADDRESS_SET_DEFAULT.available) {
      throw new ApiNotAvailableError(
        'CUSTOMER_ADDRESS_SET_DEFAULT',
        ENDPOINTS.CUSTOMER_ADDRESS_SET_DEFAULT.method,
        ENDPOINTS.CUSTOMER_ADDRESS_SET_DEFAULT.path
      );
    }
    const res = await apiClient.patch(`/addresses/${encodeURIComponent(id)}/default`, {});
    return { address: normalizeAddress(res), raw: res };
  },
};
