import { z } from "zod";

export const customerLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const customerRegisterSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(120),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || /^\+?[0-9\-\s]{7,20}$/.test(v),
        "Enter a valid phone number.",
      ),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password must be 72 characters or fewer."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be between 8 and 72 characters.")
      .max(72, "Password must be between 8 and 72 characters."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const sellerLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid seller email."),
  password: z.string().min(1, "Password is required."),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid administrator email."),
  password: z.string().min(1, "Password is required."),
});

export const sellerApplicationStatusSchema = z.object({
  email: z.string().trim().email("Enter the registered seller email address."),
});

export const sellerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, "Full name is required.").max(120),
    email: z.string().trim().email("Enter a valid personal login email."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72),
    confirmPassword: z.string(),
    business_name: z
      .string()
      .trim()
      .min(2, "Business name is required.")
      .max(150),
    business_email: z.string().trim().email("Enter a valid business email."),
    business_phone: z
      .string()
      .trim()
      .min(7, "Business phone is required.")
      .max(30),
    cnic: z
      .string()
      .trim()
      .regex(
        /^\d{5}-?\d{7}-?\d$/,
        "Enter a valid 13-digit CNIC (e.g. 42101-1234567-1).",
      ),
    business_address: z
      .string()
      .trim()
      .min(5, "Business address is required.")
      .max(255),
    city: z.string().trim().min(2, "City is required.").max(100),
    shop_name: z.string().trim().min(2, "Shop name is required.").max(150),
    shop_description: z
      .string()
      .trim()
      .min(10, "Describe your shop in at least 10 characters."),
    shop_category: z.string().trim().min(1, "Select a shop category."),
    custom_category_name: z.string().trim().max(150).optional(),
    delivery_information: z
      .string()
      .trim()
      .min(5, "Provide delivery coverage & terms."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const productFormSchema = z.object({
  name: z.string().trim().min(2, "Product name is required.").max(200),
  description: z.string().trim().optional(),
  brand: z.string().trim().max(100).optional(),
  primary_category_id: z.string().uuid("Select a valid marketplace category."),
  shop_category_ids: z.array(z.string()).optional(),
  price: z
    .number({ message: "Enter a valid price." })
    .min(0.01, "Price must be greater than 0."),
  discount_type: z.enum(["NONE", "PERCENTAGE", "FIXED"]),
  discount_value: z.number({ message: "Enter a valid discount value." }).min(0),
  sale_starts_at: z.string().optional(),
  sale_ends_at: z.string().optional(),
  stock_quantity: z
    .number({ message: "Enter stock quantity." })
    .int()
    .min(0, "Stock cannot be negative."),
  low_stock_threshold: z
    .number({ message: "Enter low stock threshold." })
    .int()
    .min(0),
  weight: z.number().min(0.01).optional(),
  is_prepaid_only: z.boolean(),
  tagIds: z
    .array(z.string().uuid("Invalid product tag selected."))
    .max(5, "You can select up to 5 product tags."),
});

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name is required.")
    .max(150, "Category name must be 150 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or fewer.")
    .optional(),
  parent_id: z.string().optional(),
  sort_order: z.number({ message: "Enter a valid sort order." }).int().min(0),
  image_url: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .optional()
    .or(z.literal("")),
});

export const createShopCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Shop category name must be at least 2 characters.")
    .max(150, "Shop category name must be 150 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or fewer.")
    .optional(),
});

export const rejectSellerSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Provide a clear reason for rejection (min 5 characters)."),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(255, "Full name must be 255 characters or fewer."),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number must be 30 characters or fewer.")
    .optional()
    .refine(
      (v) => !v || /^\+?[0-9\-\s()]{7,30}$/.test(v),
      "Enter a valid phone number.",
    ),
});

export const requestEmailChangeSchema = z.object({
  current_password: z.string().min(1, "Current password is required."),
  new_email: z.string().trim().email("Enter a valid new email address."),
});

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required."),
    new_password: z
      .string()
      .min(8, "New password must be between 8 and 72 characters.")
      .max(72, "New password must be between 8 and 72 characters."),
    confirm_new_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_new_password, {
    path: ["confirm_new_password"],
    message: "Passwords do not match.",
  })
  .refine((data) => data.current_password !== data.new_password, {
    path: ["new_password"],
    message: "New password must be different from your current password.",
  });

export const addressFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Recipient full name must be at least 2 characters.")
    .max(150, "Recipient full name must be 150 characters or fewer."),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(30, "Phone number must be 30 characters or fewer.")
    .regex(/^\+?[0-9\-\s()]{7,30}$/, "Enter a valid phone number."),
  address_line: z
    .string()
    .trim()
    .min(5, "Enter a complete street address.")
    .max(300, "Address line must be 300 characters or fewer."),
  city: z
    .string()
    .trim()
    .min(2, "City is required.")
    .max(100, "City must be 100 characters or fewer."),
  postal_code: z
    .string()
    .trim()
    .max(20, "Postal code must be 20 characters or fewer.")
    .optional()
    .or(z.literal("")),
  is_default: z.boolean(),
});

export const disableSellerSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(
      5,
      "Provide a clear reason for disabling this seller (min 5 characters).",
    )
    .max(500, "Reason must be 500 characters or fewer."),
});

export const removeSellerSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(
      5,
      "Provide a clear reason for removing this seller (min 5 characters).",
    )
    .max(500, "Reason must be 500 characters or fewer."),
});

export const enableSellerSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(500, "Note must be 500 characters or fewer.")
    .optional(),
});

export const updateCustomerStatusSchema = z.object({
  status: z.enum([
    "ACTIVE",
    "INACTIVE",
    "DISABLED",
    "SUSPENDED",
    "PENDING",
    "REMOVED",
  ]),
  reason: z
    .string()
    .trim()
    .max(500, "Reason must be 500 characters or fewer.")
    .optional(),
});

export const productTagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tag name is required.")
    .max(100, "Tag name must be 100 characters or fewer."),
});

export const updateProductTagStatusSchema = z.object({
  status: z.enum(["ACTIVE", "DISABLED", "REMOVED"]),
});

export const updatePlatformFeeSchema = z.object({
  platformFee: z
    .number({ message: "Platform fee must be a whole number." })
    .int("Platform fee must be a whole number (decimals are not allowed).")
    .min(1, "Platform fee must be at least 1 PKR."),
});

export const shippingCompanyFormSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters.")
    .max(150, "Company name must be 150 characters or fewer."),
  contactName: z
    .string()
    .trim()
    .max(120, "Contact name must be 120 characters or fewer.")
    .optional()
    .or(z.literal("")),
  contactEmail: z
    .string()
    .trim()
    .max(255, "Contact email must be 255 characters or fewer.")
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Enter a valid contact email address.",
    ),
  sameCityCharge: z
    .number({ message: "Enter a valid same-city charge in PKR." })
    .min(0, "Same-city charge cannot be negative."),
  nationwideCharge: z
    .number({ message: "Enter a valid nationwide charge in PKR." })
    .min(0, "Nationwide charge cannot be negative."),
});
