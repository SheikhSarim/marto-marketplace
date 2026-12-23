// Marto Marketplace - Core Domain Types, Enumerations & OpenAPI DTO Contracts

export type UserRole = "GUEST" | "CUSTOMER" | "SELLER" | "SUPER_ADMIN";

export type SellerStatus =
  | "PENDING"
  | "APPROVED"
  | "DISABLED"
  | "REJECTED"
  | "REMOVED";

export type ShopStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "DISABLED";

export type ProductStatus =
  | "DRAFT"
  | "ACTIVE"
  | "DISABLED"
  | "OUT_OF_STOCK"
  | "REMOVED";

export type CategoryStatus = "ACTIVE" | "DISABLED" | "REMOVED";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod = "COD" | "ONLINE";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  OrderStatus[]
> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: string;
  phone?: string;
  avatarUrl?: string;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: string;
  profile_pic?: string | null;
  avatarUrl?: string;
  phone?: string | null;
  is_email_verified: boolean;
  created_at?: string;
  createdAt: string;
  updated_at?: string;
  updatedAt: string;
}

export interface UpdateProfileDto {
  name?: string;
  phone?: string;
}

export interface UpdateAvatarResponse {
  message: string;
  profile_pic: string;
}

export interface RequestEmailChangeDto {
  current_password: string;
  new_email: string;
}

export interface VerifyEmailChangeDto {
  token: string;
}

export interface ChangePasswordDto {
  current_password: string;
  new_password: string;
}

export interface Address {
  id: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  postal_code?: string | null;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateAddressDto {
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  postal_code?: string;
  is_default?: boolean;
}

export type UpdateAddressDto = Partial<CreateAddressDto>;

export interface OpeningHourDay {
  open: string;
  close: string;
  is_closed: boolean;
}

export type ShopOpeningHours = Record<
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday",
  OpeningHourDay
>;

export interface ShopCategorySummary {
  id: string;
  name: string;
  slug?: string;
}

export type PublicShopSortBy =
  | "shop.name"
  | "shop.city"
  | "shop.created_at"
  | "shop.is_featured";

export interface PublicShopsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  shopCategoryId?: string;
  featured?: boolean;
  sortBy?: PublicShopSortBy;
  sortOrder?: "ASC" | "DESC";
}

export interface UpdateStorefrontFeaturedDto {
  is_featured: boolean;
}

export interface ShopShippingOption {
  id: string;
  companyName: string;
  logoUrl?: string | null;
  sameCityCharge?: number | string | null;
  nationwideCharge?: number | string | null;
  isDefault?: boolean;
  isEnabled?: boolean;
}

export interface Shop {
  id: string;
  sellerId: string;
  name: string;
  slug: string;
  description: string;
  logo?: string;
  logo_url?: string | null;
  logoUrl?: string | null;
  coverImage?: string;
  cover_image?: string;
  cover_image_url?: string | null;
  coverImageUrl?: string | null;
  category: string;
  category_name?: string;
  shop_category_id?: string;
  shopCategory?: ShopCategorySummary | null;
  custom_category_name?: string;
  is_featured?: boolean;
  productCount?: number;
  products?: Product[];
  shipping_options?: ShopShippingOption[];
  address: string;
  city: string;
  contactEmail: string;
  contact_email?: string;
  contactPhone: string;
  contact_phone?: string;
  openingHours?: string;
  opening_hours?: ShopOpeningHours | null;
  deliveryInfo: string;
  delivery_information?: string;
  deliveryFee?: number | null;
  estimatedDeliveryTime?: string;
  rating?: number;
  totalReviews?: number;
  status: ShopStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Seller {
  id: string;
  userId: string;
  sellerName: string;
  businessName: string;
  email: string;
  phone: string;
  cnic: string;
  address: string;
  city: string;
  status: SellerStatus;
  approved?: boolean;
  rejection_reason?: string | null;
  rejectionReason?: string | null;
  created_at?: string;
  updated_at?: string;
  business_name?: string;
  business_email?: string;
  business_phone?: string;
  business_address?: string;
  registeredDate: string;
  approvedDate?: string;
  shopId?: string;
  notes?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    email_verified?: boolean;
  };
  shops?: Array<{
    id: string;
    name: string;
    slug?: string;
    city?: string;
    logo?: string | null;
    logo_url?: string | null;
    logoUrl?: string | null;
    cover_image?: string | null;
    cover_image_url?: string | null;
    coverImageUrl?: string | null;
    status: string;
    created_at?: string;
  }>;
}

export interface SellerGovernanceReasonDto {
  reason: string;
}

export interface EnableSellerDto {
  reason?: string;
}

export interface Category {
  id: string;
  sellerId?: string | null;
  shop_id?: string | null;
  name: string;
  slug: string;
  description: string;
  iconName?: string;
  image?: string;
  image_url?: string;
  parent_id?: string | null;
  parent?: { id: string; name: string; slug?: string } | null;
  children?: Category[];
  sort_order?: number;
  scope?: "PLATFORM" | "SELLER";
  status: CategoryStatus;
  tags?: ProductTag[];
  productCount?: number;
  products_count?: number;
  created_at?: string;
  updated_at?: string;
}

export type DiscountType = "NONE" | "PERCENTAGE" | "FIXED";

export type ProductAvailability = "IN_STOCK" | "OUT_OF_STOCK";

export interface ProductImage {
  id: string;
  url: string;
  image_url?: string;
  is_primary: boolean;
  sort_order?: number;
}

export interface Product {
  id: string;
  sellerId: string;
  sellerName?: string;
  sellerBusinessName?: string;
  sellerEmail?: string;
  shopId: string;
  shopName?: string;
  shopCity?: string;
  shopStatus?: string;
  shopSlug?: string;
  shopLogo?: string;
  shopCoverImage?: string;
  categoryId: string;
  primary_category_id?: string;
  primaryCategoryName?: string;
  shop_category_ids?: string[];
  shop_categories?: Array<{ id: string; name: string; slug?: string }>;
  name: string;
  slug: string;
  description: string;
  price: number;
  discount: number;
  discount_type?: DiscountType;
  discount_value?: number;
  sale_starts_at?: string | null;
  sale_ends_at?: string | null;
  finalPrice: number;
  images: string[];
  productImages?: ProductImage[];
  stock: number;
  low_stock_threshold?: number;
  brand: string;
  tags: string[];
  tagIds?: string[];
  productTags?: ProductTag[];
  weightKg?: number;
  prepaidFlag?: boolean;
  is_prepaid_only?: boolean;
  sold_count?: number;
  status: ProductStatus;
  removed_by?: "SELLER" | "ADMIN" | null;
  removed_at?: string | null;
  disabled_by?: "SELLER" | "ADMIN" | string | null;
  availability?: ProductAvailability;
  rating?: number;
  reviewsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Order {
  id: string;
  customerNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  sellerId: string;
  shopId: string;
  shopName: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  total: number;
  sellerEarning: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  shippingAddress: {
    fullName: string;
    phone: string;
    street: string;
    area: string;
    city: string;
    postalCode: string;
  };
  deliveryOption: string;
  trackingNotes?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  id?: string;
  platformFee: number;
  currency: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdatePlatformFeeDto {
  platformFee: number;
}

export type PlatformFeeStatus = "PENDING" | "COLLECTED" | "SETTLED" | "WAIVED";

export interface PlatformFeeSellerRelation {
  id: string;
  userId?: string;
  name?: string;
  businessName?: string;
  business_name?: string;
  businessEmail?: string;
  business_email?: string;
  businessPhone?: string;
  business_phone?: string;
  city?: string;
  status?: string;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    phone?: string | null;
  };
}

export interface PlatformFeeTransaction {
  id: string;
  reference?: string;
  transactionId?: string;
  orderId?: string;
  orderNumber?: string;
  sellerId?: string;
  seller?: PlatformFeeSellerRelation | null;
  shopId?: string;
  shopName?: string;
  amount: number;
  currency: string;
  status: PlatformFeeStatus;
  notes?: string;
  description?: string;
  collectedAt?: string | null;
  settledAt?: string | null;
  waivedAt?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PlatformFeeQueryParams {
  page?: number;
  limit?: number;
  status?: PlatformFeeStatus;
  sellerId?: string;
  startDate?: string;
  endDate?: string;
}

export interface ShippingCompany {
  id: string;
  companyName: string;
  contactName?: string | null;
  contactEmail?: string | null;
  logoUrl?: string | null;
  sameCityCharge?: string | number | null;
  nationwideCharge?: string | number | null;
  isEnabled: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ShippingCompanySortBy =
  | "company.companyName"
  | "company.createdAt"
  | "company.sameCityCharge"
  | "company.nationwideCharge";

export interface ShippingCompanyQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  isEnabled?: boolean;
  isDefault?: boolean;
  sortBy?: ShippingCompanySortBy;
  sortOrder?: "ASC" | "DESC";
}

export interface CreateShippingCompanyDto {
  companyName: string;
  contactName?: string | null;
  contactEmail?: string | null;
  sameCityCharge?: number;
  nationwideCharge?: number;
}

export type UpdateShippingCompanyDto = Partial<CreateShippingCompanyDto>;

export interface UpdateShippingCompanyStatusDto {
  isEnabled: boolean;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  targetType: "SELLER" | "SHOP" | "PRODUCT" | "CATEGORY" | "ORDER" | "SETTINGS";
  targetId: string;
  details: string;
  timestamp: string;
}

export interface CartItem {
  product: Product;
  shop: {
    id: string;
    name: string;
    city?: string;
    deliveryInfo?: string;
    deliveryFee?: number | null;
  };
  sellerId: string;
  quantity: number;
}

export interface GuestCartItemRecord {
  productId: string;
  quantity: number;
}

export interface GuestCartStoragePayload {
  items: GuestCartItemRecord[];
}

export interface CartValidationIssue {
  code?: string;
  message: string;
  productId?: string;
  itemId?: string;
  shopId?: string;
  field?: string;
  severity?: "ERROR" | "WARNING" | string;
}

export interface CartValidation {
  isValid: boolean;
  issues: CartValidationIssue[];
}

export type CartValidationState = CartValidation;

export interface PublicShippingCompany {
  id: string;
  companyName: string;
  logoUrl: string | null;
  sameCityCharge: number;
  nationwideCharge: number;
  isDefault: boolean;
}

export interface HybridCartItem {
  /** Backend cart item UUID when authenticated; productId when guest */
  id: string;
  productId: string;
  quantity: number;
  productName: string;
  productSlug?: string;
  productImage?: string | null;
  effectivePrice: number | null;
  originalPrice?: number;
  lineTotal: number | null;
  stock?: number | null;
  availability?: ProductAvailability | string;
  isAvailable: boolean;
  isValid: boolean;
  shopId: string;
  shopName: string;
  shopCity?: string;
  shopLogo?: string | null;
  shopStatus?: string;
  sellerId?: string;
  isPrepaidOnly?: boolean;
  product?: Product | null;
  issues: CartValidationIssue[];
}

export interface CartShopGroup {
  shopId: string;
  shopName: string;
  shopLogo?: string | null;
  shopCity?: string;
  sellerId?: string;
  items: HybridCartItem[];
  subtotal: number;
}

export interface CartStatePayload {
  id?: string;
  status?: string;
  items: HybridCartItem[];
  shopGroups: CartShopGroup[];
  subtotal: number;
  itemsCount: number;
  validation: CartValidation;
  currency: string;
  updatedAt?: string;
}

export interface AddCartItemDto {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemDto {
  quantity: number;
}

export interface SyncCartDto {
  syncId: string;
  items: GuestCartItemRecord[];
}

export interface CheckoutPreviewDto {
  addressId: string;
  shippingCompanyId: string;
  paymentMethod: PaymentMethod | string;
}

export interface CheckoutCustomerInfo {
  customerId: string;
  userId: string;
}

export interface CheckoutDeliveryAddress {
  id: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  postalCode: string | null;
}

export interface CheckoutPreviewShopShipping {
  shopId: string;
  shopName: string;
  originCity: string;
  deliveryFee: number;
}

export interface CheckoutShippingInfo {
  companyId: string;
  companyName: string;
  shops: CheckoutPreviewShopShipping[];
  totalDeliveryFee: number;
}

export interface CheckoutPaymentInfo {
  method: PaymentMethod | string;
  status: string;
  mode: "DEMO" | null;
}

export interface CheckoutPreviewItem {
  cartItemId: string;
  productId: string;
  productName: string;
  shopId: string;
  shopName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CheckoutSummaryInfo {
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  total: number;
}

export interface CheckoutPreviewResponse {
  message: string;
  currency: string;
  customer: CheckoutCustomerInfo | null;
  deliveryAddress: CheckoutDeliveryAddress | null;
  shipping: CheckoutShippingInfo | null;
  payment: CheckoutPaymentInfo | null;
  items: CheckoutPreviewItem[];
  summary: CheckoutSummaryInfo;
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  total: number;
  shopBreakdown: CheckoutPreviewShopShipping[];
  orderCreated: boolean;
  issues: CartValidationIssue[];
  isValid: boolean;
}

export interface PaginationMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
  timestamp?: string;
}

export interface RegisterCustomerDto {
  full_name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface LoginCustomerDto {
  email: string;
  password: string;
}

export interface EmailDto {
  email: string;
}

export interface ResetPasswordDto {
  token: string;
  password: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: UserRole;
  recipientId?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  type: "ORDER" | "SELLER" | "PRODUCT" | "SYSTEM";
}

export interface MarketplaceShopCategory {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  status?: CategoryStatus;
  created_at?: string;
}

export interface CreateShopCategoryDto {
  name: string;
  description?: string;
}

export interface UpdateShopDto {
  name?: string;
  description?: string;
  shop_category_id?: string;
  custom_category_name?: string;
  address?: string;
  city?: string;
  contact_phone?: string;
  contact_email?: string;
  opening_hours?: ShopOpeningHours | null;
  delivery_information?: string;
}

export interface SellerCategory {
  id: string;
  seller_id?: string;
  sellerId?: string;
  shop_id?: string;
  shop?: { id: string; name: string; status?: string } | null;
  name: string;
  slug: string;
  description?: string;
  parent_id?: string | null;
  parent?: { id: string; name: string; slug?: string } | null;
  children?: SellerCategory[];
  sort_order: number;
  scope?: "PLATFORM" | "SELLER";
  status: CategoryStatus;
  disabled_by_admin?: boolean;
  products_count?: number;
  productCount?: number;
  image?: string;
  image_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateCategoryDto {
  name: string;
  description?: string;
  parent_id?: string;
  sort_order?: number;
  image_url?: string;
}

export interface UpdateCategoryDto {
  name?: string;
  description?: string;
  parent_id?: string | null;
  sort_order?: number;
  image_url?: string;
}

export interface CreateAdminProductCategoryDto {
  name: string;
  description?: string;
  parent_id?: string;
  sort_order?: number;
  image?: File | null;
}

export interface UpdateAdminProductCategoryDto {
  name?: string;
  description?: string;
  parent_id?: string | null;
  sort_order?: number;
  image?: File | null;
  remove_image?: boolean;
}

export type AdminCategorySortBy =
  | "sort_order"
  | "name"
  | "created_at"
  | "updated_at";

export interface AdminCategoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: AdminCategorySortBy;
  sortOrder?: "ASC" | "DESC";
}

export interface UpdateCategoryStatusDto {
  status: "ACTIVE" | "DISABLED";
}

export type CreateSellerCategoryDto = CreateCategoryDto;
export type UpdateSellerCategoryDto = UpdateCategoryDto;

// Strictly aligned with OpenAPI CreateProductDto (no undocumented sku field)
export interface CreateProductDto {
  name: string;
  description?: string;
  brand?: string;
  primary_category_id: string;
  shop_category_ids?: string[];
  price: number;
  discount_type?: DiscountType;
  discount_value?: number;
  sale_starts_at?: string;
  sale_ends_at?: string;
  stock_quantity?: number;
  low_stock_threshold?: number;
  weight?: number;
  is_prepaid_only?: boolean;
  tagIds?: string[];
}

export type UpdateProductDto = Partial<CreateProductDto>;

export interface UpdateProductStatusDto {
  status: "ACTIVE" | "DISABLED";
}

export type AdminModerationProductStatus = "ACTIVE" | "DISABLED" | "REMOVED";

export interface UpdateAdminProductStatusDto {
  status: AdminModerationProductStatus;
}

export type AdminProductSortBy =
  | "product.created_at"
  | "product.final_price"
  | "product.name"
  | "product.stock_quantity"
  | "product.sold_count"
  | "product.rating_avg"
  | "product.updated_at";

export interface AdminProductQueryParams {
  status?: ProductStatus;
  primary_category_id?: string;
  shop_category_id?: string;
  availability?: ProductAvailability;
  min_price?: number;
  max_price?: number;
  sortBy?: AdminProductSortBy;
  tagIds?: string[];
  page?: number;
}

export interface AdminShopRecord {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  logo?: string;
  logo_url?: string | null;
  logoUrl?: string | null;
  cover_image?: string;
  cover_image_url?: string | null;
  coverImageUrl?: string | null;
  category_name?: string | null;
  category?: string | ShopCategorySummary | null;
  shopCategory?: ShopCategorySummary | null;
  custom_category_name?: string | null;
  shop_category_id?: string | null;
  is_featured?: boolean;
  productCount?: number;
  address?: string;
  city?: string;
  contact_phone?: string;
  contact_email?: string;
  delivery_information?: string;
  deliveryFee?: number | null;
  rating?: number;
  status: ShopStatus;
  created_at: string;
  updated_at?: string;
  seller?: {
    id: string;
    business_name: string;
    business_email: string;
    status: SellerStatus;
    user?: {
      id: string;
      name: string;
      email: string;
      email_verified?: boolean;
    };
  };
}

export type CustomerAccountStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "DISABLED"
  | "SUSPENDED"
  | "PENDING"
  | "REMOVED";

export interface AdminCustomerListItem {
  id: string;
  name: string;
  email: string;
  profile_pic?: string | null;
  role: UserRole | string;
  status: CustomerAccountStatus;
  is_email_verified: boolean;
  created_at: string;
  last_login_at?: string | null;
}

export interface AdminCustomerOrderSummary {
  id: string;
  order_number?: string;
  orderNumber?: string;
  status?: string;
  order_status?: string;
  total?: number;
  total_amount?: number;
  payment_method?: string;
  payment_status?: string;
  created_at?: string;
}

export interface AdminCustomerDetail {
  account: {
    id: string;
    name: string;
    email: string;
    role: UserRole | string;
    status: CustomerAccountStatus;
    profile_pic?: string | null;
    is_email_verified: boolean;
    created_at: string;
    updated_at?: string;
    last_login_at?: string | null;
  };
  customer?: {
    id: string;
    full_name?: string | null;
    phone?: string | null;
    created_at?: string;
    updated_at?: string;
  } | null;
  addresses: Address[];
  orders: AdminCustomerOrderSummary[];
}

export interface UpdateCustomerStatusDto {
  status: CustomerAccountStatus;
  reason?: string;
}

export type ProductTagStatus = "ACTIVE" | "DISABLED" | "REMOVED";

export interface ProductTag {
  id: string;
  name: string;
  slug: string;
  status: ProductTagStatus;
  created_at?: string;
  updated_at?: string;
  assigned_categories_count?: number;
  products_count?: number;
}

export interface CreateProductTagDto {
  name: string;
}

export interface CreateBulkProductTagsDto {
  tags: CreateProductTagDto[];
}

export interface UpdateProductTagDto {
  name: string;
}

export interface UpdateProductTagStatusDto {
  status: ProductTagStatus;
}

export interface UpdateCategoryProductTagsDto {
  tagIds: string[];
}

export interface AdminPaymentConfig {
  codEnabled: boolean;
  onlinePaymentEnabled: boolean;
  dummyPaymentModeEnabled: boolean;
  updatedAt?: string;
}

export interface UpdatePaymentConfigDto {
  codEnabled?: boolean;
  onlinePaymentEnabled?: boolean;
  dummyPaymentModeEnabled?: boolean;
}

export interface PaymentMethodConfig {
  method: "COD" | "ONLINE";
  mode?: "DEMO" | null;
}

export interface AvailablePaymentMethodsResponse {
  paymentMethods: PaymentMethodConfig[];
}

export interface AvailablePaymentMethod {
  method: "COD" | "ONLINE";
  mode?: "DEMO" | null;
}

export interface PublicPaymentConfig {
  paymentMethods: PaymentMethodConfig[];
}
