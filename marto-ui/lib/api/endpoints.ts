export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface EndpointSpec {
  method: HttpMethod;
  path: string;
  available: boolean;
  description: string;
}

/**
 * Single source of truth for backend endpoint availability.
 * `available: true` MUST strictly reflect endpoints present in the latest api-json.json OpenAPI specification.
 * Flipping an endpoint from `false` to `true` when the backend ships it lights up the corresponding UI automatically.
 */
export const ENDPOINTS = {
  // Health & Session
  HEALTH: {
    method: "GET",
    path: "/health",
    available: true,
    description: "Public backend health check",
  },
  AUTH_SESSION: {
    method: "GET",
    path: "/auth/session",
    available: true,
    description: "Silent session check on app start",
  },
  AUTH_REFRESH: {
    method: "POST",
    path: "/auth/refresh",
    available: true,
    description: "Refresh access token using HttpOnly refresh_token cookie",
  },
  AUTH_LOGOUT: {
    method: "POST",
    path: "/auth/logout",
    available: true,
    description: "Clear active authentication session",
  },
  AUTH_VERIFY_EMAIL: {
    method: "GET",
    path: "/auth/verify-email",
    available: true,
    description: "Verify customer or seller email address via token",
  },
  AUTH_SELLER_LOGIN: {
    method: "POST",
    path: "/auth/seller/login",
    available: true,
    description: "Seller login (verified + admin-approved accounts only)",
  },
  AUTH_ADMIN_LOGIN: {
    method: "POST",
    path: "/auth/admin/login",
    available: true,
    description: "Super Admin login",
  },
  AUTH_REGISTER_SELLER: {
    method: "POST",
    path: "/auth/register/seller",
    available: true,
    description: "Seller & shop multipart registration",
  },
  AUTH_REGISTER_CUSTOMER: {
    method: "POST",
    path: "/auth/register/customer",
    available: true,
    description: "Customer registration",
  },
  AUTH_CUSTOMER_LOGIN: {
    method: "POST",
    path: "/auth/customer/login",
    available: true,
    description: "Customer login",
  },
  AUTH_CUSTOMER_RESEND_VERIFICATION: {
    method: "POST",
    path: "/auth/customer/resend-verification",
    available: true,
    description: "Resend customer verification link",
  },
  AUTH_CUSTOMER_FORGOT_PASSWORD: {
    method: "POST",
    path: "/auth/customer/forgot-password",
    available: true,
    description: "Request customer password reset email",
  },
  AUTH_CUSTOMER_RESET_PASSWORD: {
    method: "POST",
    path: "/auth/customer/reset-password",
    available: true,
    description: "Reset customer password using token",
  },
  AUTH_EMAIL_CHANGE_REQUEST: {
    method: "POST",
    path: "/auth/email/change-request",
    available: true,
    description:
      "Request email address change verification link for Customer or Seller",
  },
  AUTH_EMAIL_VERIFY: {
    method: "POST",
    path: "/auth/email/verify",
    available: true,
    description: "Verify email change token and update account email address",
  },
  AUTH_CHANGE_PASSWORD: {
    method: "PATCH",
    path: "/auth/change-password",
    available: true,
    description: "Change password for authenticated Customer or Seller",
  },

  // Authenticated User Profile (Customer & Seller)
  USER_PROFILE_GET: {
    method: "GET",
    path: "/users/me",
    available: true,
    description: "Get authenticated Customer or Seller personal profile",
  },
  USER_PROFILE_UPDATE: {
    method: "PATCH",
    path: "/users/me",
    available: true,
    description: "Update authenticated Customer or Seller personal profile",
  },
  USER_PROFILE_AVATAR: {
    method: "PATCH",
    path: "/users/me/avatar",
    available: true,
    description: "Upload profile picture for authenticated Customer or Seller",
  },

  // Customer Addresses
  CUSTOMER_ADDRESSES: {
    method: "GET",
    path: "/addresses",
    available: true,
    description: "Retrieve all saved addresses for the authenticated customer",
  },
  CUSTOMER_ADDRESS_CREATE: {
    method: "POST",
    path: "/addresses",
    available: true,
    description: "Create a new saved address for the authenticated customer",
  },
  CUSTOMER_ADDRESS_DETAIL: {
    method: "GET",
    path: "/addresses/:id",
    available: true,
    description: "Get a specific saved address by ID",
  },
  CUSTOMER_ADDRESS_UPDATE: {
    method: "PATCH",
    path: "/addresses/:id",
    available: true,
    description: "Update an existing saved address",
  },
  CUSTOMER_ADDRESS_DELETE: {
    method: "DELETE",
    path: "/addresses/:id",
    available: true,
    description: "Delete an existing saved address",
  },
  CUSTOMER_ADDRESS_SET_DEFAULT: {
    method: "PATCH",
    path: "/addresses/:id/default",
    available: true,
    description: "Mark a saved address as the customer default address",
  },

  // Sellers
  SELLER_APPLICATION_STATUS: {
    method: "POST",
    path: "/sellers/application/status",
    available: true,
    description: "Request seller application status update by email",
  },
  SELLER_MY_SHOP: {
    method: "GET",
    path: "/shops/me",
    available: true,
    description: "Authenticated seller shop details",
  },
  SELLER_UPDATE_SHOP: {
    method: "PATCH",
    path: "/shops/me",
    available: true,
    description: "Update authenticated seller shop details",
  },
  SELLER_UPDATE_SHOP_IMAGES: {
    method: "PATCH",
    path: "/shops/me/images",
    available: true,
    description: "Upload shop logo or cover image",
  },
  SELLER_UPDATE_SHOP_STATUS: {
    method: "PATCH",
    path: "/shops/me/status",
    available: true,
    description: "Set owned shop status to ACTIVE or INACTIVE",
  },

  // Shop Categories
  SHOP_CATEGORIES_ACTIVE: {
    method: "GET",
    path: "/shop-categories/active",
    available: true,
    description: "Public active marketplace shop categories",
  },
  ADMIN_CREATE_SHOP_CATEGORY: {
    method: "POST",
    path: "/admin/shop-categories",
    available: true,
    description: "Create marketplace shop category",
  },

  // Public Product Categories & Shop Collections
  PUBLIC_PRODUCT_CATEGORIES: {
    method: "GET",
    path: "/product-categories",
    available: true,
    description: "Active marketplace-wide product categories",
  },
  PUBLIC_PRODUCT_CATEGORIES_TREE: {
    method: "GET",
    path: "/product-categories/tree",
    available: true,
    description: "Active marketplace-wide product category tree",
  },
  PUBLIC_PRODUCT_CATEGORY_BY_ID: {
    method: "GET",
    path: "/product-categories/:id",
    available: true,
    description: "Get active product category details",
  },
  // Public Shops & Storefronts
  PUBLIC_SHOPS: {
    method: "GET",
    path: "/shops",
    available: true,
    description: "Public verified marketplace storefront directory",
  },
  PUBLIC_SHOP_DETAIL: {
    method: "GET",
    path: "/shops/:shopId",
    available: true,
    description: "Public storefront details and metadata",
  },
  PUBLIC_SHOP_COLLECTIONS: {
    method: "GET",
    path: "/shops/:shopId/product-categories",
    available: true,
    description: "Active custom collections for a public shop",
  },

  // Seller Shop Collections
  SELLER_SHOP_COLLECTIONS: {
    method: "GET",
    path: "/seller/shops/:shopId/product-categories",
    available: true,
    description: "Paginated custom collections for an owned shop",
  },
  SELLER_SHOP_COLLECTIONS_TREE: {
    method: "GET",
    path: "/seller/shops/:shopId/product-categories/tree",
    available: true,
    description: "Custom collection tree for an owned shop",
  },
  SELLER_SHOP_COLLECTION_DETAIL: {
    method: "GET",
    path: "/seller/shops/:shopId/product-categories/:id",
    available: true,
    description: "Get a custom collection",
  },
  SELLER_SHOP_COLLECTION_CREATE: {
    method: "POST",
    path: "/seller/shops/:shopId/product-categories",
    available: true,
    description: "Create a custom collection",
  },
  SELLER_SHOP_COLLECTION_UPDATE: {
    method: "PATCH",
    path: "/seller/shops/:shopId/product-categories/:id",
    available: true,
    description: "Update a custom collection",
  },
  SELLER_SHOP_COLLECTION_STATUS: {
    method: "PATCH",
    path: "/seller/shops/:shopId/product-categories/:id/status",
    available: true,
    description: "Enable or disable a custom collection",
  },
  SELLER_SHOP_COLLECTION_DELETE: {
    method: "DELETE",
    path: "/seller/shops/:shopId/product-categories/:id",
    available: true,
    description: "Soft-remove a custom collection",
  },

  // Admin Product Categories & Seller Moderation
  ADMIN_PRODUCT_CATEGORIES: {
    method: "GET",
    path: "/admin/product-categories",
    available: true,
    description: "List platform and seller product categories",
  },
  ADMIN_PLATFORM_CATEGORIES: {
    method: "GET",
    path: "/admin/product-categories/platform-categories",
    available: true,
    description: "List marketplace-wide PLATFORM product categories",
  },
  ADMIN_PRODUCT_CATEGORY_CREATE: {
    method: "POST",
    path: "/admin/product-categories",
    available: true,
    description: "Create platform product category",
  },
  ADMIN_PRODUCT_CATEGORY_UPDATE: {
    method: "PATCH",
    path: "/admin/product-categories/:id",
    available: true,
    description: "Update platform product category",
  },
  ADMIN_PRODUCT_CATEGORY_STATUS: {
    method: "PATCH",
    path: "/admin/product-categories/:id/status",
    available: true,
    description: "Update platform category status",
  },
  ADMIN_PRODUCT_CATEGORY_DELETE: {
    method: "DELETE",
    path: "/admin/product-categories/:id",
    available: true,
    description: "Soft-remove platform category",
  },
  ADMIN_SELLER_COLLECTIONS: {
    method: "GET",
    path: "/admin/product-categories/seller-categories",
    available: true,
    description: "List seller collections for moderation",
  },
  ADMIN_SELLER_COLLECTION_STATUS: {
    method: "PATCH",
    path: "/admin/product-categories/seller-categories/:id/status",
    available: true,
    description: "Moderate seller collection status",
  },
  ADMIN_SELLER_COLLECTION_DELETE: {
    method: "DELETE",
    path: "/admin/product-categories/seller-categories/:id",
    available: true,
    description: "Remove seller collection as moderation action",
  },

  // Public & Seller Products
  PUBLIC_PRODUCTS: {
    method: "GET",
    path: "/products",
    available: true,
    description: "Browse active public products",
  },
  PUBLIC_PRODUCT_DETAIL: {
    method: "GET",
    path: "/products/:id",
    available: true,
    description: "Public product details",
  },
  PUBLIC_PRODUCT_SIMILAR: {
    method: "GET",
    path: "/products/:id/similar",
    available: true,
    description: "Get similar public products ranked by shared active tags",
  },
  SELLER_PRODUCTS: {
    method: "GET",
    path: "/seller/shops/:shopId/products",
    available: true,
    description: "Paginated seller shop products",
  },
  SELLER_PRODUCT_DETAIL: {
    method: "GET",
    path: "/seller/shops/:shopId/products/:id",
    available: true,
    description: "Seller shop product detail",
  },
  SELLER_PRODUCT_CREATE: {
    method: "POST",
    path: "/seller/shops/:shopId/products",
    available: true,
    description: "Create product for owned shop",
  },
  SELLER_PRODUCT_UPDATE: {
    method: "PATCH",
    path: "/seller/shops/:shopId/products/:id",
    available: true,
    description: "Update product for owned shop",
  },
  SELLER_PRODUCT_STATUS: {
    method: "PATCH",
    path: "/seller/shops/:shopId/products/:id/status",
    available: true,
    description: "Enable or disable seller product",
  },
  SELLER_PRODUCT_DELETE: {
    method: "DELETE",
    path: "/seller/shops/:shopId/products/:id",
    available: true,
    description: "Soft-remove seller product",
  },
  SELLER_PRODUCT_IMAGE_UPLOAD: {
    method: "POST",
    path: "/seller/shops/:shopId/products/:id/images",
    available: true,
    description: "Upload product images (max 8)",
  },
  SELLER_PRODUCT_IMAGE_PRIMARY: {
    method: "PATCH",
    path: "/seller/shops/:shopId/products/:id/images/:imageId/primary",
    available: true,
    description: "Set primary product image",
  },
  SELLER_PRODUCT_IMAGE_DELETE: {
    method: "DELETE",
    path: "/seller/shops/:shopId/products/:id/images/:imageId",
    available: true,
    description: "Delete product image",
  },
  SELLER_AVAILABLE_CATEGORY_TAGS: {
    method: "GET",
    path: "/seller/product-tags/categories/:categoryId/available",
    available: true,
    description:
      "Get up to 12 active global product tags available for a selected platform category",
  },

  // Admin Sellers & Shops
  ADMIN_SELLERS: {
    method: "GET",
    path: "/admin/sellers",
    available: true,
    description: "Paginated seller applications and accounts",
  },
  ADMIN_SELLER_DETAIL: {
    method: "GET",
    path: "/admin/sellers/:sellerId",
    available: true,
    description:
      "Retrieve full business, applicant, and shop details for a seller",
  },
  ADMIN_SELLER_APPROVE: {
    method: "PATCH",
    path: "/admin/:sellerId/approve",
    available: true,
    description: "Approve seller application",
  },
  ADMIN_SELLER_REJECT: {
    method: "PATCH",
    path: "/admin/:sellerId/reject",
    available: true,
    description: "Reject seller application",
  },
  ADMIN_SELLER_DISABLE: {
    method: "PATCH",
    path: "/admin/sellers/:sellerId/disable",
    available: true,
    description: "Disable an approved seller and deactivate associated shops",
  },
  ADMIN_SELLER_ENABLE: {
    method: "PATCH",
    path: "/admin/sellers/:sellerId/enable",
    available: true,
    description: "Re-enable a disabled seller and activate associated shops",
  },
  ADMIN_SELLER_REMOVE: {
    method: "PATCH",
    path: "/admin/sellers/:sellerId/remove",
    available: true,
    description:
      "Mark a seller account as removed while preserving historical records",
  },
  ADMIN_SHOPS: {
    method: "GET",
    path: "/admin/shops",
    available: true,
    description: "Paginated marketplace shops",
  },
  ADMIN_SHOP_DETAIL: {
    method: "GET",
    path: "/admin/shops/:shopId",
    available: true,
    description: "Admin shop detail view",
  },
  ADMIN_SHOP_STATUS: {
    method: "PATCH",
    path: "/admin/shops/:shopId/status",
    available: true,
    description: "Update shop status (ACTIVE, INACTIVE, SUSPENDED, DISABLED)",
  },
  ADMIN_STOREFRONT_FEATURED: {
    method: "PATCH",
    path: "/admin/storefronts/:shopId/featured",
    available: true,
    description: "Feature or unfeature a public storefront",
  },

  // Admin Products
  ADMIN_PRODUCTS: {
    method: "GET",
    path: "/admin/products",
    available: true,
    description: "Get all marketplace products with filters and sorting",
  },
  ADMIN_PRODUCT_DETAIL: {
    method: "GET",
    path: "/admin/products/:id",
    available: true,
    description: "Get full product details for Super Admin moderation",
  },
  ADMIN_PRODUCT_STATUS: {
    method: "PATCH",
    path: "/admin/products/:id/status",
    available: true,
    description: "Update product moderation status (ACTIVE, DISABLED, REMOVED)",
  },
  ADMIN_PRODUCT_RESTORE: {
    method: "PATCH",
    path: "/admin/products/:id/restore",
    available: true,
    description: "Restore a removed product and move it to draft",
  },

  // Admin Customers
  ADMIN_CUSTOMERS: {
    method: "GET",
    path: "/admin/customers",
    available: true,
    description:
      "Paginated customer accounts with search, status filtering, and sorting",
  },
  ADMIN_CUSTOMER_DETAIL: {
    method: "GET",
    path: "/admin/customers/:customerId",
    available: true,
    description:
      "Retrieve customer account, profile, saved addresses, and orders",
  },
  ADMIN_CUSTOMER_STATUS: {
    method: "PATCH",
    path: "/admin/customers/:customerId/status",
    available: true,
    description: "Update customer account status",
  },
  ADMIN_CUSTOMER_AVATAR_UPDATE: {
    method: "PATCH",
    path: "/admin/customers/:customerId/avatar",
    available: true,
    description: "Upload or replace customer profile picture",
  },
  ADMIN_CUSTOMER_AVATAR_DELETE: {
    method: "DELETE",
    path: "/admin/customers/:customerId/avatar",
    available: true,
    description: "Remove customer profile picture",
  },

  // Admin Product Tags & Category Assignments
  ADMIN_PRODUCT_TAGS: {
    method: "GET",
    path: "/admin/product-tags",
    available: true,
    description: "List global product tags with optional status filter",
  },
  ADMIN_PRODUCT_TAG_CREATE: {
    method: "POST",
    path: "/admin/product-tags",
    available: true,
    description: "Create a single global product tag",
  },
  ADMIN_PRODUCT_TAG_BULK_CREATE: {
    method: "POST",
    path: "/admin/product-tags/bulk",
    available: true,
    description: "Create up to 100 global product tags in a single transaction",
  },
  ADMIN_PRODUCT_TAG_DETAIL: {
    method: "GET",
    path: "/admin/product-tags/:id",
    available: true,
    description: "Retrieve a single global product tag by ID",
  },
  ADMIN_PRODUCT_TAG_UPDATE: {
    method: "PATCH",
    path: "/admin/product-tags/:id",
    available: true,
    description: "Update a global product tag name and regenerate slug",
  },
  ADMIN_PRODUCT_TAG_STATUS: {
    method: "PATCH",
    path: "/admin/product-tags/:id/status",
    available: true,
    description:
      "Update a global product tag status (ACTIVE, DISABLED, REMOVED)",
  },
  ADMIN_CATEGORY_TAG_ASSIGNMENTS: {
    method: "GET",
    path: "/admin/product-tags/categories/:categoryId/assignments",
    available: true,
    description: "Get global product tags assigned to a platform category",
  },
  ADMIN_CATEGORY_TAG_ASSIGNMENTS_UPDATE: {
    method: "PUT",
    path: "/admin/product-tags/categories/:categoryId/assignments",
    available: true,
    description:
      "Replace global product tag assignments for a platform category",
  },

  // Platform Settings & Platform Fee Ledger
  PLATFORM_SETTINGS: {
    method: "GET",
    path: "/admin/platform-settings",
    available: true,
    description: "Get platform settings (Super Admin only)",
  },
  PLATFORM_SETTINGS_UPDATE_FEE: {
    method: "PATCH",
    path: "/admin/platform-settings/platform-fee",
    available: true,
    description: "Update platform fee in PKR (Super Admin only)",
  },
  PLATFORM_FEES: {
    method: "GET",
    path: "/platform-fees",
    available: true,
    description: "Get all platform fee transactions",
  },
  PLATFORM_FEE_DETAIL: {
    method: "GET",
    path: "/platform-fees/:id",
    available: true,
    description: "Get platform fee transaction details",
  },

  // Payment Configuration (Admin & Public)
  ADMIN_PAYMENT_CONFIG_GET: {
    method: "GET",
    path: "/admin/payment-config",
    available: true,
    description: "Get global payment configuration (Super Admin only)",
  },
  ADMIN_PAYMENT_CONFIG_UPDATE: {
    method: "PATCH",
    path: "/admin/payment-config",
    available: true,
    description: "Update global payment configuration (Super Admin only)",
  },
  PUBLIC_PAYMENT_CONFIG: {
    method: "GET",
    path: "/payment-config",
    available: true,
    description: "Get publicly enabled payment methods for checkout",
  },

  // Admin Shipping Companies
  ADMIN_SHIPPING_COMPANIES: {
    method: "GET",
    path: "/admin/shipping-companies",
    available: true,
    description:
      "Get paginated shipping companies with search, filtering, and sorting",
  },
  ADMIN_SHIPPING_COMPANY_CREATE: {
    method: "POST",
    path: "/admin/shipping-companies",
    available: true,
    description: "Create a shipping company",
  },
  ADMIN_SHIPPING_COMPANY_DETAIL: {
    method: "GET",
    path: "/admin/shipping-companies/:id",
    available: true,
    description: "Get shipping company details",
  },
  ADMIN_SHIPPING_COMPANY_UPDATE: {
    method: "PATCH",
    path: "/admin/shipping-companies/:id",
    available: true,
    description: "Update shipping company details",
  },
  ADMIN_SHIPPING_COMPANY_DELETE: {
    method: "DELETE",
    path: "/admin/shipping-companies/:id",
    available: true,
    description: "Soft delete shipping company",
  },
  ADMIN_SHIPPING_COMPANY_SET_DEFAULT: {
    method: "PATCH",
    path: "/admin/shipping-companies/:id/default",
    available: true,
    description: "Set shipping company as default",
  },
  ADMIN_SHIPPING_COMPANY_STATUS: {
    method: "PATCH",
    path: "/admin/shipping-companies/:id/status",
    available: true,
    description: "Enable or disable shipping company",
  },
  ADMIN_SHIPPING_COMPANY_LOGO_UPLOAD: {
    method: "PATCH",
    path: "/admin/shipping-companies/:id/logo",
    available: true,
    description: "Upload or replace shipping company logo",
  },
  ADMIN_SHIPPING_COMPANY_LOGO_DELETE: {
    method: "DELETE",
    path: "/admin/shipping-companies/:id/logo",
    available: true,
    description: "Remove shipping company logo",
  },

  // Public Shipping Companies
  PUBLIC_SHIPPING_COMPANIES: {
    method: "GET",
    path: "/shipping-companies",
    available: true,
    description:
      "Get all publicly enabled shipping companies and their delivery charges",
  },
  PUBLIC_SHIPPING_COMPANY_DEFAULT: {
    method: "GET",
    path: "/shipping-companies/default",
    available: true,
    description: "Get active default platform shipping company for checkout",
  },

  // Hybrid Cart (Authenticated CUSTOMER only)
  CART_GET: {
    method: "GET",
    path: "/cart",
    available: true,
    description:
      "Get authenticated customer cart with authoritative pricing and validation",
  },
  CART_CLEAR: {
    method: "DELETE",
    path: "/cart",
    available: true,
    description: "Clear authenticated customer cart",
  },
  CART_ADD_ITEM: {
    method: "POST",
    path: "/cart/items",
    available: true,
    description: "Add product item to authenticated customer cart",
  },
  CART_UPDATE_ITEM: {
    method: "PATCH",
    path: "/cart/items/:itemId",
    available: true,
    description: "Update cart item quantity for authenticated customer",
  },
  CART_REMOVE_ITEM: {
    method: "DELETE",
    path: "/cart/items/:itemId",
    available: true,
    description: "Remove cart item for authenticated customer",
  },
  CART_SYNC: {
    method: "POST",
    path: "/cart/sync",
    available: true,
    description:
      "Idempotently merge guest cart items into customer cart on login",
  },

  // Checkout Preview (Authenticated CUSTOMER only; no order creation)
  CHECKOUT_PREVIEW: {
    method: "POST",
    path: "/checkout/preview",
    available: true,
    description:
      "Calculate authoritative checkout totals breakdown without creating an order",
  },

  // =========================================================================
  // NOT YET IN OPENAPI SPECIFICATION (available: false -> <FeatureUnavailable />)
  // =========================================================================
  ORDERS_CHECKOUT: {
    method: "POST",
    path: "/orders",
    available: false,
    description: "Create single-seller checkout order",
  },
  CUSTOMER_ORDERS: {
    method: "GET",
    path: "/orders/my",
    available: false,
    description: "Customer order history & tracking",
  },
  SELLER_ORDERS: {
    method: "GET",
    path: "/seller/orders",
    available: false,
    description: "Seller order fulfillment queue & status transitions",
  },
  SELLER_REVENUE: {
    method: "GET",
    path: "/seller/revenue",
    available: false,
    description: "Seller earnings & payout settlement ledger",
  },
  ADMIN_ORDERS: {
    method: "GET",
    path: "/admin/orders",
    available: false,
    description: "Admin platform order audit ledger",
  },
  ADMIN_METRICS: {
    method: "GET",
    path: "/admin/metrics",
    available: false,
    description: "Admin platform GMV, order & fee analytics",
  },
  AUDIT_LOGS: {
    method: "GET",
    path: "/admin/audit-logs",
    available: false,
    description: "Security & administrative action logs",
  },
  PRODUCT_REVIEWS: {
    method: "GET",
    path: "/products/:id/reviews",
    available: false,
    description: "Customer product ratings & verified reviews",
  },
  NOTIFICATIONS: {
    method: "GET",
    path: "/notifications",
    available: false,
    description: "Real-time role-based notifications feed",
  },
} as const satisfies Record<string, EndpointSpec>;

export type EndpointKey = keyof typeof ENDPOINTS;
