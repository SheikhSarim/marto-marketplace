import { apiClient } from '@/lib/api-client';
import { ENDPOINTS } from '@/lib/api/endpoints';
import { ApiNotAvailableError } from '@/lib/api/errors';
import {
  ApiResponse,
  CreateBulkProductTagsDto,
  CreateProductTagDto,
  ProductTag,
  ProductTagStatus,
  UpdateCategoryProductTagsDto,
  UpdateProductTagDto,
} from '@/types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function normalizeProductTag(raw: unknown): ProductTag {
  const outer = asRecord(raw);
  // Support direct ProductTag or pivot assignment wrapper { tag: { ... } }
  const r = outer.tag && typeof outer.tag === 'object' ? asRecord(outer.tag) : outer;
  const name = typeof r.name === 'string' ? r.name : '';

  return {
    id: String(r.id || outer.tag_id || outer.tagId || ''),
    name,
    slug:
      typeof r.slug === 'string' && r.slug
        ? r.slug
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    status: (typeof r.status === 'string'
      ? r.status.toUpperCase()
      : 'ACTIVE') as ProductTagStatus,
    created_at: typeof r.created_at === 'string' ? r.created_at : undefined,
    updated_at: typeof r.updated_at === 'string' ? r.updated_at : undefined,
    assigned_categories_count:
      typeof r.assigned_categories_count === 'number'
        ? r.assigned_categories_count
        : undefined,
    products_count:
      typeof r.products_count === 'number' ? r.products_count : undefined,
  };
}

function extractTagList(response: unknown): ProductTag[] {
  if (Array.isArray(response)) {
    return response.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  const r = asRecord(response);
  if (Array.isArray(r.data)) {
    return r.data.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  const nested = asRecord(r.data);
  if (Array.isArray(nested.items)) {
    return nested.items.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  if (Array.isArray(nested.tags)) {
    return nested.tags.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  if (Array.isArray(nested.assignments)) {
    return nested.assignments.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  if (Array.isArray(r.tags)) {
    return r.tags.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  if (Array.isArray(r.assignments)) {
    return r.assignments.map(normalizeProductTag).filter((t) => Boolean(t.id));
  }
  return [];
}

function extractMessage(response: unknown, fallback: string): string {
  const r = asRecord(response);
  if (typeof r.message === 'string' && r.message.trim()) return r.message.trim();
  return fallback;
}

export const productTagService = {
  async getProductTags(status?: ProductTagStatus): Promise<ApiResponse<ProductTag[]>> {
    if (!ENDPOINTS.ADMIN_PRODUCT_TAGS.available) {
      throw new ApiNotAvailableError(
        'ADMIN_PRODUCT_TAGS',
        ENDPOINTS.ADMIN_PRODUCT_TAGS.method,
        ENDPOINTS.ADMIN_PRODUCT_TAGS.path
      );
    }

    const qp = new URLSearchParams();
    if (status) qp.set('status', status);
    const qs = qp.toString();
    const url = qs
      ? `${ENDPOINTS.ADMIN_PRODUCT_TAGS.path}?${qs}`
      : ENDPOINTS.ADMIN_PRODUCT_TAGS.path;

    const response = await apiClient.get<unknown>(url);
    const rec = asRecord(response);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, 'Product tags retrieved successfully.'),
      data: extractTagList(response),
    };
  },

  async getProductTagById(id: string): Promise<ApiResponse<ProductTag>> {
    if (!ENDPOINTS.ADMIN_PRODUCT_TAG_DETAIL.available) {
      throw new ApiNotAvailableError(
        'ADMIN_PRODUCT_TAG_DETAIL',
        ENDPOINTS.ADMIN_PRODUCT_TAG_DETAIL.method,
        ENDPOINTS.ADMIN_PRODUCT_TAG_DETAIL.path
      );
    }
    const response = await apiClient.get<unknown>(
      `/admin/product-tags/${encodeURIComponent(id)}`
    );
    const rec = asRecord(response);
    const rawTag = rec.data && typeof rec.data === 'object' ? rec.data : response;
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, 'Product tag retrieved successfully.'),
      data: normalizeProductTag(rawTag),
    };
  },

  async createProductTag(dto: CreateProductTagDto): Promise<ApiResponse<ProductTag>> {
    if (!ENDPOINTS.ADMIN_PRODUCT_TAG_CREATE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_PRODUCT_TAG_CREATE',
        ENDPOINTS.ADMIN_PRODUCT_TAG_CREATE.method,
        ENDPOINTS.ADMIN_PRODUCT_TAG_CREATE.path
      );
    }
    const response = await apiClient.post<unknown>(
      ENDPOINTS.ADMIN_PRODUCT_TAG_CREATE.path,
      { name: dto.name.trim() }
    );
    const rec = asRecord(response);
    const rawTag = rec.data && typeof rec.data === 'object' ? rec.data : response;
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 201,
      message: extractMessage(response, 'Product tag created successfully.'),
      data: normalizeProductTag(rawTag),
    };
  },

  async createBulkProductTags(
    dto: CreateBulkProductTagsDto
  ): Promise<ApiResponse<ProductTag[]>> {
    if (!ENDPOINTS.ADMIN_PRODUCT_TAG_BULK_CREATE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_PRODUCT_TAG_BULK_CREATE',
        ENDPOINTS.ADMIN_PRODUCT_TAG_BULK_CREATE.method,
        ENDPOINTS.ADMIN_PRODUCT_TAG_BULK_CREATE.path
      );
    }
    const response = await apiClient.post<unknown>(
      ENDPOINTS.ADMIN_PRODUCT_TAG_BULK_CREATE.path,
      {
        tags: dto.tags.map((t) => ({ name: t.name.trim() })),
      }
    );
    const rec = asRecord(response);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 201,
      message: extractMessage(response, 'Product tags created successfully.'),
      data: extractTagList(response),
    };
  },

  async updateProductTag(
    id: string,
    dto: UpdateProductTagDto
  ): Promise<ApiResponse<ProductTag>> {
    if (!ENDPOINTS.ADMIN_PRODUCT_TAG_UPDATE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_PRODUCT_TAG_UPDATE',
        ENDPOINTS.ADMIN_PRODUCT_TAG_UPDATE.method,
        ENDPOINTS.ADMIN_PRODUCT_TAG_UPDATE.path
      );
    }
    const response = await apiClient.patch<unknown>(
      `/admin/product-tags/${encodeURIComponent(id)}`,
      { name: dto.name.trim() }
    );
    const rec = asRecord(response);
    const rawTag = rec.data && typeof rec.data === 'object' ? rec.data : response;
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, 'Product tag updated successfully.'),
      data: normalizeProductTag(rawTag),
    };
  },

  async updateProductTagStatus(
    id: string,
    status: ProductTagStatus
  ): Promise<ApiResponse<ProductTag>> {
    if (!ENDPOINTS.ADMIN_PRODUCT_TAG_STATUS.available) {
      throw new ApiNotAvailableError(
        'ADMIN_PRODUCT_TAG_STATUS',
        ENDPOINTS.ADMIN_PRODUCT_TAG_STATUS.method,
        ENDPOINTS.ADMIN_PRODUCT_TAG_STATUS.path
      );
    }
    const response = await apiClient.patch<unknown>(
      `/admin/product-tags/${encodeURIComponent(id)}/status`,
      { status }
    );
    const rec = asRecord(response);
    const rawTag = rec.data && typeof rec.data === 'object' ? rec.data : response;
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, `Product tag marked as ${status}.`),
      data: normalizeProductTag(rawTag),
    };
  },

  async getCategoryTagAssignments(
    categoryId: string
  ): Promise<ApiResponse<ProductTag[]>> {
    if (!ENDPOINTS.ADMIN_CATEGORY_TAG_ASSIGNMENTS.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CATEGORY_TAG_ASSIGNMENTS',
        ENDPOINTS.ADMIN_CATEGORY_TAG_ASSIGNMENTS.method,
        ENDPOINTS.ADMIN_CATEGORY_TAG_ASSIGNMENTS.path
      );
    }
    const response = await apiClient.get<unknown>(
      `/admin/product-tags/categories/${encodeURIComponent(categoryId)}/assignments`
    );
    const rec = asRecord(response);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, 'Category tag assignments retrieved.'),
      data: extractTagList(response),
    };
  },

  async updateCategoryTagAssignments(
    categoryId: string,
    dto: UpdateCategoryProductTagsDto
  ): Promise<ApiResponse<ProductTag[]>> {
    if (!ENDPOINTS.ADMIN_CATEGORY_TAG_ASSIGNMENTS_UPDATE.available) {
      throw new ApiNotAvailableError(
        'ADMIN_CATEGORY_TAG_ASSIGNMENTS_UPDATE',
        ENDPOINTS.ADMIN_CATEGORY_TAG_ASSIGNMENTS_UPDATE.method,
        ENDPOINTS.ADMIN_CATEGORY_TAG_ASSIGNMENTS_UPDATE.path
      );
    }
    const response = await apiClient.put<unknown>(
      `/admin/product-tags/categories/${encodeURIComponent(categoryId)}/assignments`,
      { tagIds: dto.tagIds }
    );
    const rec = asRecord(response);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, 'Category tag assignments saved successfully.'),
      data: extractTagList(response),
    };
  },

  async getSellerAvailableCategoryTags(
    categoryId: string
  ): Promise<ApiResponse<ProductTag[]>> {
    if (!ENDPOINTS.SELLER_AVAILABLE_CATEGORY_TAGS.available) {
      throw new ApiNotAvailableError(
        'SELLER_AVAILABLE_CATEGORY_TAGS',
        ENDPOINTS.SELLER_AVAILABLE_CATEGORY_TAGS.method,
        ENDPOINTS.SELLER_AVAILABLE_CATEGORY_TAGS.path
      );
    }
    const response = await apiClient.get<unknown>(
      `/seller/product-tags/categories/${encodeURIComponent(categoryId)}/available`
    );
    const rec = asRecord(response);
    // Hard cap at 12 active tags per backend specification
    const availableTags = extractTagList(response).slice(0, 12);
    return {
      success: typeof rec.success === 'boolean' ? rec.success : true,
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : 200,
      message: extractMessage(response, 'Available category tags retrieved.'),
      data: availableTags,
    };
  },
};
