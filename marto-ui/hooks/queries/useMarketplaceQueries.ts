import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  productService,
  ProductFilterParams,
} from "@/services/product.service";
import { categoryService } from "@/services/category.service";
import { shopService } from "@/services/shop.service";
import { adminService } from "@/services/admin.service";
import { userService } from "@/services/user.service";
import { authService } from "@/services/auth.service";
import { addressService } from "@/services/address.service";
import { productTagService } from "@/services/productTag.service";
import { shippingCompanyService } from "@/services/shippingCompany.service";
import { paymentConfigService } from "@/services/paymentConfig.service";
import { checkoutService } from "@/services/checkout.service";
import { useAuthStore } from "@/lib/stores/useAuthStore";
import { ApiError } from "@/lib/api/errors";
import {
  ApiResponse,
  AdminPaymentConfig,
  AvailablePaymentMethodsResponse,
  CreateAddressDto,
  CreateAdminProductCategoryDto,
  CreateCategoryDto,
  CreateProductDto,
  CreateShopCategoryDto,
  ProductAvailability,
  ProductStatus,
  RequestEmailChangeDto,
  ShopStatus,
  UpdateAddressDto,
  UpdateAdminProductCategoryDto,
  UpdateCategoryDto,
  UpdateProductDto,
  UpdateProfileDto,
  UpdateShopDto,
  VerifyEmailChangeDto,
  ChangePasswordDto,
  CustomerAccountStatus,
  UpdateCustomerStatusDto,
  ProductTag,
  ProductTagStatus,
  CreateProductTagDto,
  CreateBulkProductTagsDto,
  UpdateProductTagDto,
  UpdateCategoryProductTagsDto,
  AdminCategoryQueryParams,
  AdminProductQueryParams,
  AdminModerationProductStatus,
  UpdatePlatformFeeDto,
  PlatformFeeQueryParams,
  PublicShopsQueryParams,
  ShippingCompanyQueryParams,
  CreateShippingCompanyDto,
  UpdateShippingCompanyDto,
  UpdatePaymentConfigDto,
  CheckoutPreviewDto,
} from "@/types";

export const queryKeys = {
  publicProducts: (filters?: ProductFilterParams) =>
    ["publicProducts", filters] as const,
  publicProduct: (id: string) => ["publicProduct", id] as const,
  publicProductSimilar: (id: string, limit = 10) =>
    ["publicProductSimilar", id, limit] as const,
  publicCategories: ["publicCategories"] as const,
  publicCategoryDetail: (id: string) => ["publicCategoryDetail", id] as const,
  publicCategoryTree: ["publicCategoryTree"] as const,
  publicShops: (params?: PublicShopsQueryParams) =>
    ["publicShopsDirectory", params ?? null] as const,
  publicShopDetail: (shopId: string) => ["publicShopDetail", shopId] as const,
  publicShopCollections: (shopId: string) =>
    ["publicShopCollections", shopId] as const,
  activeShopCategories: ["activeShopCategories"] as const,
  myShop: ["myShop"] as const,
  myShopImageVersion: ["myShopImageVersion"] as const,
  sellerProducts: (shopId: string, params?: Record<string, unknown>) =>
    ["sellerProducts", shopId, params] as const,
  sellerCollections: (shopId: string, params?: Record<string, unknown>) =>
    ["sellerCollections", shopId, params] as const,
  sellerCollectionTree: (shopId: string) =>
    ["sellerCollectionTree", shopId] as const,
  sellerAvailableCategoryTags: (categoryId: string) =>
    ["sellerAvailableCategoryTags", categoryId] as const,
  adminSellers: (params?: Record<string, unknown>) =>
    ["adminSellers", params] as const,
  adminSellerDetail: (sellerId: string) =>
    ["adminSellerDetail", sellerId] as const,
  adminCustomers: (params?: Record<string, unknown>) =>
    ["adminCustomers", params] as const,
  adminCustomerDetail: (customerId: string) =>
    ["adminCustomerDetail", customerId] as const,
  adminShops: (params?: Record<string, unknown>) =>
    ["adminShops", params] as const,
  adminShopDetail: (shopId: string) => ["adminShopDetail", shopId] as const,
  adminProducts: (params?: AdminProductQueryParams) =>
    ["adminProducts", params ?? null] as const,
  adminProductDetail: (productId: string) =>
    ["adminProductDetail", productId] as const,
  adminProductCategories: (params?: AdminCategoryQueryParams) =>
    ["adminProductCategories", params ?? null] as const,
  adminPlatformCategories: (params?: AdminCategoryQueryParams) =>
    ["adminPlatformCategories", params ?? null] as const,
  adminSellerCollections: (params?: AdminCategoryQueryParams) =>
    ["adminSellerCollections", params ?? null] as const,
  adminProductTags: (status?: ProductTagStatus) =>
    ["adminProductTags", status ?? "ALL"] as const,
  adminProductTagDetail: (id: string) => ["adminProductTagDetail", id] as const,
  adminCategoryTagAssignments: (categoryId: string) =>
    ["adminCategoryTagAssignments", categoryId] as const,
  myProfile: ["myProfile"] as const,
  customerAddresses: ["customerAddresses"] as const,
  customerAddressDetail: (id: string) => ["customerAddress", id] as const,
  platformSettings: ["platformSettings"] as const,
  platformFees: (params?: PlatformFeeQueryParams) =>
    ["platformFees", params ?? null] as const,
  platformFeeDetail: (id: string) => ["platformFeeDetail", id] as const,
  adminShippingCompanies: (params?: ShippingCompanyQueryParams) =>
    ["adminShippingCompanies", params ?? null] as const,
  adminShippingCompanyDetail: (id: string) =>
    ["adminShippingCompanyDetail", id] as const,
  adminPaymentConfig: ["adminPaymentConfig"] as const,
  publicPaymentMethods: ["publicPaymentMethods"] as const,
  publicShippingCompanies: ["publicShippingCompanies"] as const,
  defaultShippingCompany: ["defaultShippingCompany"] as const,
};

// User Profile & Email Change Queries & Mutations (Customer & Seller)
export function useMyProfile(enabled = true) {
  return useQuery({
    queryKey: queryKeys.myProfile,
    queryFn: () => userService.getMyProfile(),
    enabled,
  });
}

export function useUpdateMyProfile() {
  const qc = useQueryClient();
  const syncProfileToUser = useAuthStore((s) => s.syncProfileToUser);

  return useMutation({
    mutationFn: (dto: UpdateProfileDto) => userService.updateMyProfile(dto),
    onSuccess: (res) => {
      syncProfileToUser(res.profile);
      qc.invalidateQueries({ queryKey: queryKeys.myProfile });
    },
  });
}

export function useUpdateMyAvatar() {
  const qc = useQueryClient();
  const syncProfileToUser = useAuthStore((s) => s.syncProfileToUser);

  return useMutation({
    mutationFn: (file: File) => userService.updateMyAvatar(file),
    onSuccess: (res) => {
      if (res.profile_pic) {
        syncProfileToUser({
          profile_pic: res.profile_pic,
          avatarUrl: res.profile_pic,
        });
      }
      qc.invalidateQueries({ queryKey: queryKeys.myProfile });
    },
  });
}

export function useRequestEmailChange() {
  return useMutation({
    mutationFn: (dto: RequestEmailChangeDto) =>
      authService.requestEmailChange(dto),
  });
}

export function useVerifyEmailChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: VerifyEmailChangeDto) =>
      authService.verifyEmailChange(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.myProfile });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (dto: ChangePasswordDto) => authService.changePassword(dto),
  });
}

// Customer Addresses Queries & Mutations
export function useCustomerAddresses(enabled = true) {
  return useQuery({
    queryKey: queryKeys.customerAddresses,
    queryFn: () => addressService.getAddresses(),
    enabled,
  });
}

export function useCustomerAddress(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.customerAddressDetail(id || ""),
    queryFn: () => addressService.getAddressById(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAddressMutations() {
  const qc = useQueryClient();
  const invalidate = (id?: string) => {
    qc.invalidateQueries({ queryKey: queryKeys.customerAddresses });
    if (id) {
      qc.invalidateQueries({ queryKey: queryKeys.customerAddressDetail(id) });
    }
  };

  return {
    createAddress: useMutation({
      mutationFn: (dto: CreateAddressDto) => addressService.createAddress(dto),
      onSuccess: () => invalidate(),
    }),
    updateAddress: useMutation({
      mutationFn: ({ id, dto }: { id: string; dto: UpdateAddressDto }) =>
        addressService.updateAddress(id, dto),
      onSuccess: (_, vars) => invalidate(vars.id),
    }),
    deleteAddress: useMutation({
      mutationFn: (id: string) => addressService.deleteAddress(id),
      onSuccess: (_, id) => invalidate(id),
    }),
    setDefaultAddress: useMutation({
      mutationFn: (id: string) => addressService.setDefaultAddress(id),
      onSuccess: (_, id) => invalidate(id),
    }),
  };
}

// Public Storefront Queries
export function usePublicProducts(
  filters: ProductFilterParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.publicProducts(filters),
    queryFn: () => productService.getPublicProducts(filters),
    enabled,
  });
}

export function usePublicProduct(id: string) {
  return useQuery({
    queryKey: queryKeys.publicProduct(id),
    queryFn: () => productService.getPublicProductById(id),
    enabled: Boolean(id),
  });
}

export function useSimilarPublicProducts(id: string, limit = 10) {
  return useQuery({
    queryKey: queryKeys.publicProductSimilar(id, limit),
    queryFn: () => productService.getSimilarPublicProducts(id, limit),
    enabled: Boolean(id),
  });
}

export function usePublicCategories() {
  return useQuery({
    queryKey: queryKeys.publicCategories,
    queryFn: () => categoryService.getPublicCategories(),
  });
}

export function usePublicCategoryDetail(
  id: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.publicCategoryDetail(id || ""),
    queryFn: () => categoryService.getPublicCategoryById(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function usePublicCategoryTags(categoryId: string | undefined) {
  const { data: categoriesRes } = usePublicCategories();
  const {
    data: categoryDetailRes,
    isLoading: categoryDetailLoading,
    error: categoryDetailError,
    refetch: refetchCategoryDetail,
  } = usePublicCategoryDetail(categoryId, Boolean(categoryId));

  const categoryLevelTags = useMemo(() => {
    if (!categoryId) return [];
    const fromDetail = categoryDetailRes?.data?.tags || [];
    const fromList =
      (categoriesRes?.data || []).find((c) => c.id === categoryId)?.tags || [];
    const map = new Map<string, ProductTag>();
    for (const tag of [...fromDetail, ...fromList]) {
      if (tag.id && tag.name && tag.status === "ACTIVE") {
        map.set(tag.id, tag);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [categoryId, categoryDetailRes?.data?.tags, categoriesRes?.data]);

  const shouldFallbackToProducts =
    Boolean(categoryId) &&
    !categoryDetailLoading &&
    categoryLevelTags.length === 0;

  const {
    data: categoryProductsRes,
    isLoading: categoryProductsLoading,
    error: categoryProductsError,
    refetch: refetchCategoryProducts,
  } = usePublicProducts(
    {
      status: "ACTIVE",
      primary_category_id: categoryId,
      limit: 50,
    },
    shouldFallbackToProducts,
  );

  const tags = useMemo(() => {
    if (!categoryId) return [];
    if (categoryLevelTags.length > 0) return categoryLevelTags;
    const map = new Map<string, ProductTag>();
    for (const prod of categoryProductsRes?.data || []) {
      for (const tag of prod.productTags || []) {
        if (tag.id && tag.name && tag.status === "ACTIVE") {
          map.set(tag.id, tag);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [categoryId, categoryLevelTags, categoryProductsRes?.data]);

  const isLoading =
    Boolean(categoryId) &&
    (categoryDetailLoading ||
      (shouldFallbackToProducts && categoryProductsLoading));

  const error =
    categoryLevelTags.length === 0 && shouldFallbackToProducts
      ? categoryProductsError || categoryDetailError
      : categoryDetailError;

  const refetch = () => {
    refetchCategoryDetail();
    if (shouldFallbackToProducts) {
      refetchCategoryProducts();
    }
  };

  return { tags, isLoading, error, refetch };
}

export function usePublicCategoryTree() {
  return useQuery({
    queryKey: queryKeys.publicCategoryTree,
    queryFn: () => categoryService.getPublicCategoryTree(),
  });
}

export function usePublicShops(
  params?: PublicShopsQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.publicShops(params),
    queryFn: () => shopService.getPublicShops(params),
    enabled,
    placeholderData: (prev) => prev,
    retry: (failureCount, err) => {
      if (
        err instanceof ApiError &&
        (err.statusCode === 400 || err.statusCode === 404)
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function usePublicShopDetail(shopId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.publicShopDetail(shopId),
    queryFn: () => shopService.getPublicShopById(shopId),
    enabled: Boolean(shopId) && enabled,
    retry: (failureCount, err) => {
      if (
        err instanceof ApiError &&
        (err.statusCode === 400 || err.statusCode === 404)
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function usePublicShopCollections(shopId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.publicShopCollections(shopId),
    queryFn: () => categoryService.getPublicShopCollections(shopId),
    enabled: Boolean(shopId) && enabled,
    retry: (failureCount, err) => {
      if (
        err instanceof ApiError &&
        (err.statusCode === 400 || err.statusCode === 404)
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function useActiveShopCategories() {
  return useQuery({
    queryKey: queryKeys.activeShopCategories,
    queryFn: () => categoryService.getActiveShopCategories(),
  });
}

// Seller Queries & Mutations
export function useMyShop(enabled = true) {
  return useQuery({
    queryKey: queryKeys.myShop,
    queryFn: () => shopService.getMyShop(),
    enabled,
  });
}

export function useMyShopImageVersion() {
  const { data } = useQuery<number>({
    queryKey: queryKeys.myShopImageVersion,
    queryFn: () => 0,
    initialData: 0,
    staleTime: Infinity,
  });
  return data ?? 0;
}

export function useUpdateMyShop() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateShopDto) => shopService.updateMyShop(dto),
    onSuccess: (res) => {
      if (res?.data?.id) {
        qc.setQueryData(queryKeys.myShop, res);
      }
      qc.invalidateQueries({ queryKey: queryKeys.myShop });
      qc.invalidateQueries({ queryKey: ["publicShopsDirectory"] });
      qc.invalidateQueries({ queryKey: ["publicShopDetail"] });
    },
  });
}

export function useUpdateMyShopImages() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      shopService.updateMyShopImages(formData),
    onSuccess: async (res) => {
      const incoming = res?.data;
      if (incoming) {
        qc.setQueryData(queryKeys.myShop, (prev: unknown) => {
          const prevRes = prev as
            | { data?: Record<string, unknown> }
            | undefined;
          const prevShop = prevRes?.data;
          if (!prevShop) {
            return incoming.id && incoming.name ? res : prev;
          }
          const nextLogo =
            incoming.logo_url || incoming.logoUrl || incoming.logo;
          const nextCover =
            incoming.cover_image_url ||
            incoming.coverImageUrl ||
            incoming.cover_image ||
            incoming.coverImage;
          return {
            ...(prevRes as object),
            ...res,
            data: {
              ...prevShop,
              ...(incoming.id ? { id: incoming.id } : {}),
              ...(incoming.name ? { name: incoming.name } : {}),
              ...(nextLogo
                ? { logo: nextLogo, logo_url: nextLogo, logoUrl: nextLogo }
                : {}),
              ...(nextCover
                ? {
                    coverImage: nextCover,
                    cover_image: nextCover,
                    cover_image_url: nextCover,
                    coverImageUrl: nextCover,
                  }
                : {}),
            },
          };
        });
      }

      qc.setQueryData(queryKeys.myShopImageVersion, Date.now());
      await qc.invalidateQueries({ queryKey: queryKeys.myShop });
      await qc.refetchQueries({ queryKey: queryKeys.myShop, type: "active" });

      qc.invalidateQueries({ queryKey: ["publicShopsDirectory"] });
      qc.invalidateQueries({ queryKey: ["publicShopDetail"] });
      qc.invalidateQueries({ queryKey: ["adminShops"] });
      qc.invalidateQueries({ queryKey: ["adminShopDetail"] });
      qc.invalidateQueries({ queryKey: ["adminSellers"] });
      qc.invalidateQueries({ queryKey: ["adminSellerDetail"] });
      qc.invalidateQueries({ queryKey: ["publicProducts"] });
      qc.invalidateQueries({ queryKey: ["publicProduct"] });
    },
  });
}

export function useUpdateMyShopStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: "ACTIVE" | "INACTIVE") =>
      shopService.updateMyShopStatus(status),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.myShop }),
  });
}

export function useSellerProducts(
  shopId: string | undefined,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: ProductStatus;
    primary_category_id?: string;
    shop_category_id?: string;
    availability?: ProductAvailability;
    sortBy?: ProductFilterParams["sortBy"];
  },
) {
  return useQuery({
    queryKey: queryKeys.sellerProducts(shopId || "", params),
    queryFn: () => productService.getSellerShopProducts(shopId!, params),
    enabled: Boolean(shopId),
  });
}

export function useSellerAvailableCategoryTags(
  categoryId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.sellerAvailableCategoryTags(categoryId || ""),
    queryFn: () =>
      productTagService.getSellerAvailableCategoryTags(categoryId!),
    enabled: Boolean(categoryId) && enabled,
  });
}

export function useSellerProductMutations(shopId: string | undefined) {
  const qc = useQueryClient();
  const invalidate = () => {
    if (shopId) qc.invalidateQueries({ queryKey: ["sellerProducts", shopId] });
    qc.invalidateQueries({ queryKey: ["publicProducts"] });
  };

  return {
    createProduct: useMutation({
      mutationFn: (dto: CreateProductDto) =>
        productService.createSellerShopProduct(shopId!, dto),
      onSuccess: invalidate,
    }),
    updateProduct: useMutation({
      mutationFn: ({ id, dto }: { id: string; dto: UpdateProductDto }) =>
        productService.updateSellerShopProduct(shopId!, id, dto),
      onSuccess: invalidate,
    }),
    toggleStatus: useMutation({
      mutationFn: ({
        id,
        status,
      }: {
        id: string;
        status: "ACTIVE" | "DISABLED";
      }) => productService.updateSellerShopProductStatus(shopId!, id, status),
      onSuccess: invalidate,
    }),
    deleteProduct: useMutation({
      mutationFn: (id: string) =>
        productService.deleteSellerShopProduct(shopId!, id),
      onSuccess: invalidate,
    }),
  };
}

export function useSellerCollections(
  shopId: string | undefined,
  params?: { page?: number; limit?: number; search?: string },
) {
  return useQuery({
    queryKey: queryKeys.sellerCollections(shopId || "", params),
    queryFn: () => categoryService.getSellerShopCollections(shopId!, params),
    enabled: Boolean(shopId),
  });
}

export function useSellerCollectionMutations(shopId: string | undefined) {
  const qc = useQueryClient();
  const invalidate = () => {
    if (shopId) {
      qc.invalidateQueries({ queryKey: ["sellerCollections", shopId] });
      qc.invalidateQueries({
        queryKey: queryKeys.sellerCollectionTree(shopId),
      });
    }
  };
  return {
    createCollection: useMutation({
      mutationFn: (dto: CreateCategoryDto) =>
        categoryService.createSellerShopCollection(shopId!, dto),
      onSuccess: invalidate,
    }),
    updateCollection: useMutation({
      mutationFn: ({ id, dto }: { id: string; dto: UpdateCategoryDto }) =>
        categoryService.updateSellerShopCollection(shopId!, id, dto),
      onSuccess: invalidate,
    }),
    toggleCollectionStatus: useMutation({
      mutationFn: ({
        id,
        status,
      }: {
        id: string;
        status: "ACTIVE" | "DISABLED";
      }) =>
        categoryService.updateSellerShopCollectionStatus(shopId!, id, status),
      onSuccess: invalidate,
    }),
    deleteCollection: useMutation({
      mutationFn: (id: string) =>
        categoryService.removeSellerShopCollection(shopId!, id),
      onSuccess: invalidate,
    }),
  };
}

// Admin Queries & Mutations
export function useAdminSellers(params?: {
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
}) {
  return useQuery({
    queryKey: queryKeys.adminSellers(params),
    queryFn: () => adminService.getSellersPaginated(params),
  });
}

export function useAdminSellerDetail(
  sellerId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminSellerDetail(sellerId || ""),
    queryFn: () => adminService.getSellerDetails(sellerId!),
    enabled: Boolean(sellerId) && enabled,
  });
}

export function useAdminShops(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: ShopStatus;
  sortBy?: "shop.created_at" | "shop.name" | "shop.status";
  sortOrder?: "ASC" | "DESC";
}) {
  return useQuery({
    queryKey: queryKeys.adminShops(params),
    queryFn: () => adminService.getShopsPaginated(params),
  });
}

export function useAdminSellerActions() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["adminSellers"] });
    qc.invalidateQueries({ queryKey: ["adminSellerDetail"] });
    qc.invalidateQueries({ queryKey: ["adminShops"] });
    qc.invalidateQueries({ queryKey: ["adminShopDetail"] });
    qc.invalidateQueries({ queryKey: ["publicShopsDirectory"] });
    qc.invalidateQueries({ queryKey: ["publicShopDetail"] });
  };
  return {
    approveSeller: useMutation({
      mutationFn: (sellerId: string) => adminService.approveSeller(sellerId),
      onSuccess: invalidate,
    }),
    rejectSeller: useMutation({
      mutationFn: ({
        sellerId,
        reason,
      }: {
        sellerId: string;
        reason: string;
      }) => adminService.rejectSeller(sellerId, reason),
      onSuccess: invalidate,
    }),
    disableSeller: useMutation({
      mutationFn: ({
        sellerId,
        reason,
      }: {
        sellerId: string;
        reason: string;
      }) => adminService.disableSeller(sellerId, reason),
      onSuccess: invalidate,
    }),
    enableSeller: useMutation({
      mutationFn: ({
        sellerId,
        reason,
      }: {
        sellerId: string;
        reason?: string;
      }) => adminService.enableSeller(sellerId, reason),
      onSuccess: invalidate,
    }),
    removeSeller: useMutation({
      mutationFn: ({
        sellerId,
        reason,
      }: {
        sellerId: string;
        reason: string;
      }) => adminService.removeSeller(sellerId, reason),
      onSuccess: invalidate,
    }),
    updateShopStatus: useMutation({
      mutationFn: ({
        shopId,
        status,
      }: {
        shopId: string;
        status: ShopStatus;
      }) => adminService.updateAdminShopStatus(shopId, status),
      onSuccess: invalidate,
    }),
    updateStorefrontFeatured: useMutation({
      mutationFn: ({
        shopId,
        is_featured,
      }: {
        shopId: string;
        is_featured: boolean;
      }) => adminService.updateStorefrontFeatured(shopId, is_featured),
      onSuccess: invalidate,
    }),
  };
}

export function useAdminCustomers(params?: {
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
}) {
  return useQuery({
    queryKey: queryKeys.adminCustomers(params),
    queryFn: () => adminService.getCustomersPaginated(params),
  });
}

export function useAdminCustomerDetail(
  customerId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminCustomerDetail(customerId || ""),
    queryFn: () => adminService.getCustomerDetails(customerId!),
    enabled: Boolean(customerId) && enabled,
  });
}

export function useAdminCustomerActions() {
  const qc = useQueryClient();
  const invalidate = (customerId?: string) => {
    qc.invalidateQueries({ queryKey: ["adminCustomers"] });
    if (customerId) {
      qc.invalidateQueries({
        queryKey: queryKeys.adminCustomerDetail(customerId),
      });
    } else {
      qc.invalidateQueries({ queryKey: ["adminCustomerDetail"] });
    }
  };

  return {
    updateCustomerStatus: useMutation({
      mutationFn: ({
        customerId,
        status,
        reason,
      }: { customerId: string } & UpdateCustomerStatusDto) =>
        adminService.updateCustomerStatus(customerId, { status, reason }),
      onSuccess: (_res, vars) => invalidate(vars.customerId),
    }),
    updateCustomerAvatar: useMutation({
      mutationFn: ({ customerId, file }: { customerId: string; file: File }) =>
        adminService.updateCustomerAvatar(customerId, file),
      onSuccess: (_res, vars) => invalidate(vars.customerId),
    }),
    removeCustomerAvatar: useMutation({
      mutationFn: (customerId: string) =>
        adminService.removeCustomerAvatar(customerId),
      onSuccess: (_res, customerId) => invalidate(customerId),
    }),
  };
}

export function useAdminProducts(
  params?: AdminProductQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminProducts(params),
    queryFn: () => productService.getAdminProducts(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useAdminProductDetail(
  productId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminProductDetail(productId || ""),
    queryFn: () => productService.getAdminProductById(productId!),
    enabled: Boolean(productId) && enabled,
  });
}

export function useAdminProductMutations() {
  const qc = useQueryClient();
  const invalidateProduct = (productId: string) => {
    qc.invalidateQueries({ queryKey: ["adminProducts"] });
    qc.invalidateQueries({ queryKey: queryKeys.adminProductDetail(productId) });
    qc.invalidateQueries({ queryKey: ["publicProducts"] });
    qc.invalidateQueries({ queryKey: queryKeys.publicProduct(productId) });
  };

  return {
    updateProductStatus: useMutation({
      mutationFn: ({
        productId,
        status,
      }: {
        productId: string;
        status: AdminModerationProductStatus;
      }) => productService.updateAdminProductStatus(productId, status),
      onSuccess: (_res, vars) => invalidateProduct(vars.productId),
    }),
    restoreProduct: useMutation({
      mutationFn: (productId: string) =>
        productService.restoreAdminProduct(productId),
      onSuccess: (_res, productId) => invalidateProduct(productId),
    }),
  };
}

export function useAdminCategories(
  params?: AdminCategoryQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminProductCategories(params),
    queryFn: () => categoryService.getAdminProductCategories(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useAdminPlatformCategories(
  params?: AdminCategoryQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminPlatformCategories(params),
    queryFn: () => categoryService.getAdminPlatformCategories(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useAdminSellerCollections(
  params?: AdminCategoryQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminSellerCollections(params),
    queryFn: () => categoryService.getAdminSellerCollections(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useAdminCategoryMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["adminProductCategories"] });
    qc.invalidateQueries({ queryKey: ["adminPlatformCategories"] });
    qc.invalidateQueries({ queryKey: ["adminSellerCollections"] });
    qc.invalidateQueries({ queryKey: queryKeys.activeShopCategories });
    qc.invalidateQueries({ queryKey: queryKeys.publicCategories });
    qc.invalidateQueries({ queryKey: queryKeys.publicCategoryTree });
  };
  return {
    createShopCategory: useMutation({
      mutationFn: (dto: CreateShopCategoryDto) =>
        categoryService.createAdminShopCategory(dto),
      onSuccess: invalidate,
    }),
    createProductCategory: useMutation({
      mutationFn: (dto: CreateAdminProductCategoryDto) =>
        categoryService.createCategory(dto),
      onSuccess: invalidate,
    }),
    updateProductCategory: useMutation({
      mutationFn: ({
        id,
        dto,
      }: {
        id: string;
        dto: UpdateAdminProductCategoryDto;
      }) => categoryService.updateCategory(id, dto),
      onSuccess: invalidate,
    }),
    updateProductCategoryStatus: useMutation({
      mutationFn: ({
        id,
        status,
      }: {
        id: string;
        status: "ACTIVE" | "DISABLED";
      }) => categoryService.updateCategoryStatus(id, status),
      onSuccess: invalidate,
    }),
    deleteProductCategory: useMutation({
      mutationFn: (id: string) =>
        categoryService.removeAdminProductCategory(id),
      onSuccess: invalidate,
    }),
    moderateSellerCollectionStatus: useMutation({
      mutationFn: ({
        id,
        status,
      }: {
        id: string;
        status: "ACTIVE" | "DISABLED";
      }) => categoryService.updateAdminSellerCollectionStatus(id, status),
      onSuccess: invalidate,
    }),
    deleteSellerCollection: useMutation({
      mutationFn: (id: string) =>
        categoryService.removeAdminSellerCollection(id),
      onSuccess: invalidate,
    }),
  };
}

// Admin Product Tags & Category Tag Assignments
export function useAdminProductTags(status?: ProductTagStatus) {
  return useQuery({
    queryKey: queryKeys.adminProductTags(status),
    queryFn: () => productTagService.getProductTags(status),
  });
}

export function useAdminProductTagDetail(
  id: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminProductTagDetail(id || ""),
    queryFn: () => productTagService.getProductTagById(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAdminCategoryTagAssignments(
  categoryId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminCategoryTagAssignments(categoryId || ""),
    queryFn: () => productTagService.getCategoryTagAssignments(categoryId!),
    enabled: Boolean(categoryId) && enabled,
  });
}

export function useAdminProductTagMutations() {
  const qc = useQueryClient();
  const invalidateTags = (tagId?: string) => {
    qc.invalidateQueries({ queryKey: ["adminProductTags"] });
    if (tagId) {
      qc.invalidateQueries({
        queryKey: queryKeys.adminProductTagDetail(tagId),
      });
    } else {
      qc.invalidateQueries({ queryKey: ["adminProductTagDetail"] });
    }
    qc.invalidateQueries({ queryKey: ["adminCategoryTagAssignments"] });
  };

  return {
    createTag: useMutation({
      mutationFn: (dto: CreateProductTagDto) =>
        productTagService.createProductTag(dto),
      onSuccess: () => invalidateTags(),
    }),
    createBulkTags: useMutation({
      mutationFn: (dto: CreateBulkProductTagsDto) =>
        productTagService.createBulkProductTags(dto),
      onSuccess: () => invalidateTags(),
    }),
    updateTag: useMutation({
      mutationFn: ({ id, dto }: { id: string; dto: UpdateProductTagDto }) =>
        productTagService.updateProductTag(id, dto),
      onSuccess: (_res, vars) => invalidateTags(vars.id),
    }),
    updateTagStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: ProductTagStatus }) =>
        productTagService.updateProductTagStatus(id, status),
      onSuccess: (_res, vars) => invalidateTags(vars.id),
    }),
    updateCategoryAssignments: useMutation({
      mutationFn: ({
        categoryId,
        dto,
      }: {
        categoryId: string;
        dto: UpdateCategoryProductTagsDto;
      }) => productTagService.updateCategoryTagAssignments(categoryId, dto),
      onSuccess: (_res, vars) => {
        qc.invalidateQueries({
          queryKey: queryKeys.adminCategoryTagAssignments(vars.categoryId),
        });
      },
    }),
  };
}

// Platform Settings
export function usePlatformSettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.platformSettings,
    queryFn: () => adminService.getPlatformSettings(),
    enabled,
  });
}

export function useUpdatePlatformFee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdatePlatformFeeDto) =>
      adminService.updatePlatformFee(dto),
    onSuccess: (res) => {
      if (res?.data) {
        qc.setQueryData(queryKeys.platformSettings, res);
      }
      qc.invalidateQueries({ queryKey: queryKeys.platformSettings });
    },
  });
}

// Platform Fee Ledger (Read-Only)
export function usePlatformFees(
  params?: PlatformFeeQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.platformFees(params),
    queryFn: () => adminService.getPlatformFees(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function usePlatformFeeDetail(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.platformFeeDetail(id || ""),
    queryFn: () => adminService.getPlatformFeeById(id!),
    enabled: Boolean(id) && enabled,
  });
}

// Payment Configuration (Admin & Public)
export function useAdminPaymentConfig(enabled = true) {
  return useQuery<ApiResponse<AdminPaymentConfig>>({
    queryKey: queryKeys.adminPaymentConfig,
    queryFn: () => paymentConfigService.getAdminPaymentConfig(),
    enabled,
  });
}

export function useUpdateAdminPaymentConfig() {
  const qc = useQueryClient();
  return useMutation<
    ApiResponse<AdminPaymentConfig>,
    Error,
    UpdatePaymentConfigDto
  >({
    mutationFn: (dto: UpdatePaymentConfigDto) =>
      paymentConfigService.updateAdminPaymentConfig(dto),
    onSuccess: (res) => {
      if (res?.data) {
        qc.setQueryData<ApiResponse<AdminPaymentConfig>>(
          queryKeys.adminPaymentConfig,
          res,
        );
      }
      qc.invalidateQueries({ queryKey: queryKeys.adminPaymentConfig });
      qc.invalidateQueries({ queryKey: queryKeys.publicPaymentMethods });
    },
  });
}

export function usePublicPaymentMethods(enabled = true) {
  return useQuery<ApiResponse<AvailablePaymentMethodsResponse>>({
    queryKey: queryKeys.publicPaymentMethods,
    queryFn: () => paymentConfigService.getAvailablePaymentMethods(),
    enabled,
  });
}

// Public Shipping Companies (for Checkout Preview)
export function usePublicShippingCompanies(enabled = true) {
  return useQuery({
    queryKey: queryKeys.publicShippingCompanies,
    queryFn: () => shippingCompanyService.getPublicShippingCompanies(),
    enabled,
    retry: (failureCount, err) => {
      if (
        err instanceof ApiError &&
        (err.statusCode === 404 || err.statusCode === 400)
      ) {
        return false;
      }
      return failureCount < 1;
    },
  });
}

export function useDefaultShippingCompany(enabled = true) {
  return useQuery({
    queryKey: queryKeys.defaultShippingCompany,
    queryFn: () => shippingCompanyService.getDefaultShippingCompany(),
    enabled,
    retry: (failureCount, err) => {
      if (
        err instanceof ApiError &&
        (err.statusCode === 404 || err.statusCode === 400)
      ) {
        return false;
      }
      return failureCount < 1;
    },
  });
}

export function useCheckoutPreview() {
  return useMutation({
    mutationFn: (dto: CheckoutPreviewDto) =>
      checkoutService.previewCheckout(dto),
  });
}

// Admin Shipping Companies
export function useAdminShippingCompanies(
  params?: ShippingCompanyQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminShippingCompanies(params),
    queryFn: () => shippingCompanyService.getAdminShippingCompanies(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useAdminShippingCompanyDetail(
  id: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.adminShippingCompanyDetail(id || ""),
    queryFn: () => shippingCompanyService.getAdminShippingCompanyById(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAdminShippingCompanyMutations() {
  const qc = useQueryClient();

  const invalidateShippingCompanies = (id?: string) => {
    qc.invalidateQueries({ queryKey: ["adminShippingCompanies"] });
    if (id) {
      qc.invalidateQueries({
        queryKey: queryKeys.adminShippingCompanyDetail(id),
      });
    } else {
      qc.invalidateQueries({ queryKey: ["adminShippingCompanyDetail"] });
    }
  };

  return {
    createCompany: useMutation({
      mutationFn: (dto: CreateShippingCompanyDto) =>
        shippingCompanyService.createAdminShippingCompany(dto),
      onSuccess: () => invalidateShippingCompanies(),
    }),
    updateCompany: useMutation({
      mutationFn: ({
        id,
        dto,
      }: {
        id: string;
        dto: UpdateShippingCompanyDto;
      }) => shippingCompanyService.updateAdminShippingCompany(id, dto),
      onSuccess: (_res, vars) => invalidateShippingCompanies(vars.id),
    }),
    deleteCompany: useMutation({
      mutationFn: (id: string) =>
        shippingCompanyService.deleteAdminShippingCompany(id),
      onSuccess: (_res, id) => invalidateShippingCompanies(id),
    }),
    setDefaultCompany: useMutation({
      mutationFn: (id: string) =>
        shippingCompanyService.setDefaultAdminShippingCompany(id),
      onSuccess: () => invalidateShippingCompanies(),
    }),
    updateCompanyStatus: useMutation({
      mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
        shippingCompanyService.updateAdminShippingCompanyStatus(id, isEnabled),
      onSuccess: (_res, vars) => invalidateShippingCompanies(vars.id),
    }),
    uploadCompanyLogo: useMutation({
      mutationFn: ({ id, file }: { id: string; file: File }) =>
        shippingCompanyService.uploadAdminShippingCompanyLogo(id, file),
      onSuccess: (_res, vars) => invalidateShippingCompanies(vars.id),
    }),
    removeCompanyLogo: useMutation({
      mutationFn: (id: string) =>
        shippingCompanyService.removeAdminShippingCompanyLogo(id),
      onSuccess: (_res, id) => invalidateShippingCompanies(id),
    }),
  };
}
