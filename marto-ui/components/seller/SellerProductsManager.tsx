"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus,
  Pencil,
  Trash2,
  Power,
  ImagePlus,
  Star,
  Loader2,
  X,
  Tags,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  RefreshCw,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  useMyShop,
  useSellerProducts,
  useSellerProductMutations,
  usePublicCategories,
  useSellerCollections,
  useSellerAvailableCategoryTags,
} from "@/hooks/queries/useMarketplaceQueries";
import { productService } from "@/services/product.service";
import { productFormSchema } from "@/lib/schemas";
import { Product } from "@/types";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { SafeImage } from "@/components/ui/SafeImage";
import { PriceTag } from "@/components/ui/PriceTag";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

type ProductFormValues = z.infer<typeof productFormSchema>;

interface SellerProductsManagerProps {
  initialMode?: "list" | "create" | "edit";
  editProductId?: string;
}

export function SellerProductsManager({
  initialMode = "list",
  editProductId,
}: SellerProductsManagerProps) {
  const { data: shopRes, isLoading: shopLoading } = useMyShop();
  const shopId = shopRes?.data?.id;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const {
    data: productsRes,
    isLoading,
    error,
    refetch,
  } = useSellerProducts(shopId, {
    page,
    limit: 12,
    search: search.trim() || undefined,
  });

  const { data: publicCatsRes } = usePublicCategories();
  const { data: sellerColsRes } = useSellerCollections(shopId, { limit: 100 });
  const mutations = useSellerProductMutations(shopId);

  const [formOpen, setFormOpen] = useState(
    initialMode === "create" || initialMode === "edit",
  );
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);

  const primaryCategories = (publicCatsRes?.data || []).filter(
    (c) => c.status === "ACTIVE",
  );
  const shopCollections = (sellerColsRes?.data || []).filter(
    (c) => c.status === "ACTIVE",
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    clearErrors,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: "",
      description: "",
      brand: "",
      primary_category_id: "",
      shop_category_ids: [],
      price: 0,
      discount_type: "NONE",
      discount_value: 0,
      stock_quantity: 0,
      low_stock_threshold: 5,
      is_prepaid_only: false,
      tagIds: [],
    },
  });

  const discountType = watch("discount_type");
  const selectedCollectionIds = watch("shop_category_ids") || [];
  const selectedCategoryId = watch("primary_category_id") || "";
  const selectedTagIds = watch("tagIds") || [];

  const {
    data: availableTagsRes,
    isLoading: availableTagsLoading,
    isFetching: availableTagsFetching,
    error: availableTagsError,
    refetch: refetchAvailableTags,
  } = useSellerAvailableCategoryTags(
    selectedCategoryId || undefined,
    formOpen && Boolean(selectedCategoryId),
  );

  const isTagsLoading =
    Boolean(selectedCategoryId) &&
    (availableTagsLoading || availableTagsFetching);
  const availableTagsErrorMessage =
    selectedCategoryId && !isTagsLoading && availableTagsError
      ? availableTagsError instanceof Error
        ? availableTagsError.message
        : "Failed to load category tags."
      : null;
  const isTagsReady =
    Boolean(selectedCategoryId) &&
    !isTagsLoading &&
    !availableTagsError &&
    Boolean(availableTagsRes);

  // Hard cap at 12 tags total per API contract; show top 5 initially unless expanded
  const cappedAvailableTags = useMemo(
    () => (availableTagsRes?.data || []).slice(0, 12),
    [availableTagsRes?.data],
  );
  const totalAvailable = cappedAvailableTags.length;
  const hasNoAvailableTags = isTagsReady && totalAvailable === 0;
  const hasAvailableTags = isTagsReady && totalAvailable > 0;

  const visibleTags = showAllTags
    ? cappedAvailableTags
    : cappedAvailableTags.slice(0, 5);
  const hasMoreTags = totalAvailable > 5;

  const availableTagMap = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const t of cappedAvailableTags) {
      map.set(t.id, { id: t.id, name: t.name });
    }
    return map;
  }, [cappedAvailableTags]);

  const hiddenSelectedTags = useMemo(() => {
    if (showAllTags) return [];
    const visibleIds = new Set(visibleTags.map((t) => t.id));
    return selectedTagIds
      .filter((id) => !visibleIds.has(id) && availableTagMap.has(id))
      .map((id) => availableTagMap.get(id)!);
  }, [showAllTags, visibleTags, selectedTagIds, availableTagMap]);

  const unavailableSelectedTags = useMemo(() => {
    if (!hasAvailableTags) {
      return [];
    }
    const existingTagMeta = new Map(
      (editingProduct?.productTags || []).map((t) => [t.id, t.name]),
    );
    return selectedTagIds
      .filter((id) => !availableTagMap.has(id))
      .map((id) => ({
        id,
        name: existingTagMeta.get(id) || "Unavailable tag",
      }));
  }, [
    hasAvailableTags,
    selectedTagIds,
    availableTagMap,
    editingProduct?.productTags,
  ]);

  // Keep tagIds empty and clear min-tag validation whenever selected category has 0 active tags
  useEffect(() => {
    if (hasNoAvailableTags) {
      if (selectedTagIds.length > 0) {
        setValue("tagIds", [], { shouldValidate: false, shouldDirty: false });
      }
      clearErrors("tagIds");
    }
  }, [hasNoAvailableTags, selectedTagIds.length, setValue, clearErrors]);

  // Surface category-tags fetch failures via toast without triggering during loading
  useEffect(() => {
    if (formOpen && selectedCategoryId && availableTagsErrorMessage) {
      toast.error(availableTagsErrorMessage);
    }
  }, [formOpen, selectedCategoryId, availableTagsErrorMessage]);

  const extractInitialTagIds = (product: Product): string[] => {
    const source =
      product.tagIds && product.tagIds.length > 0
        ? product.tagIds
        : product.productTags?.map((t) => t.id) || [];
    return Array.from(new Set(source.filter(Boolean))).slice(0, 5);
  };

  // Load requested product when entering in edit mode directly via route
  useEffect(() => {
    if (initialMode !== "edit" || !editProductId || !shopId) return;
    productService
      .getSellerShopProductById(shopId, editProductId)
      .then((res) => {
        if (res.data) openEditModal(res.data, true);
      })
      .catch(() => {
        toast.error("Could not load requested product for editing.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode, editProductId, shopId]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setShowAllTags(false);
    reset({
      name: "",
      description: "",
      brand: "",
      primary_category_id: "",
      shop_category_ids: [],
      price: 0,
      discount_type: "NONE",
      discount_value: 0,
      stock_quantity: 0,
      low_stock_threshold: 5,
      is_prepaid_only: false,
      tagIds: [],
    });
    setFormOpen(true);
  };

  const openEditModal = (product: Product, skipDetailRefresh = false) => {
    const initialTagIds = extractInitialTagIds(product);
    setEditingProduct(product);
    setShowAllTags(false);
    reset({
      name: product.name,
      description: product.description || "",
      brand: product.brand || "",
      primary_category_id:
        product.primary_category_id || product.categoryId || "",
      shop_category_ids: product.shop_category_ids || [],
      price: product.price,
      discount_type: product.discount_type || "NONE",
      discount_value: product.discount_value || 0,
      stock_quantity: product.stock,
      low_stock_threshold: product.low_stock_threshold ?? 5,
      weight: product.weightKg,
      is_prepaid_only: Boolean(product.is_prepaid_only),
      tagIds: initialTagIds,
    });
    setFormOpen(true);

    // Ensure full product tags/images are hydrated from detail endpoint if list row omitted them
    if (!skipDetailRefresh && shopId) {
      productService
        .getSellerShopProductById(shopId, product.id)
        .then((res) => {
          if (!res.data) return;
          setEditingProduct(res.data);
          const detailTagIds = extractInitialTagIds(res.data);
          if (
            detailTagIds.length > 0 &&
            !getFieldState("tagIds").isDirty &&
            !getFieldState("primary_category_id").isDirty
          ) {
            setValue("tagIds", detailTagIds, {
              shouldValidate: true,
              shouldDirty: false,
            });
          }
        })
        .catch(() => {
          // Keep initial row data silently if detail refresh fails
        });
    }
  };

  const handleToggleTag = (tagId: string) => {
    const isSelected = selectedTagIds.includes(tagId);
    if (isSelected) {
      const next = selectedTagIds.filter((id) => id !== tagId);
      setValue("tagIds", next, { shouldValidate: true, shouldDirty: true });
      return;
    }
    if (selectedTagIds.length >= 5) {
      toast.error("You can select up to 5 tags per product.");
      return;
    }
    const next = [...selectedTagIds, tagId];
    setValue("tagIds", next, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = async (values: ProductFormValues) => {
    if (isTagsLoading) {
      toast.error("Please wait while tags for this category finish loading.");
      return;
    }
    if (availableTagsErrorMessage) {
      toast.error(availableTagsErrorMessage);
      return;
    }
    if (hasNoAvailableTags) {
      toast.error("No active product tags are assigned to this category yet.");
      return;
    }

    const uniqueTagIds = Array.from(new Set(values.tagIds)).slice(0, 5);
    if (uniqueTagIds.length < 1) {
      toast.error("Select at least 1 product tag before saving.");
      return;
    }

    try {
      const payload = {
        name: values.name,
        description: values.description || undefined,
        brand: values.brand || undefined,
        primary_category_id: values.primary_category_id,
        shop_category_ids: values.shop_category_ids?.length
          ? values.shop_category_ids
          : undefined,
        price: values.price,
        discount_type: values.discount_type,
        discount_value:
          values.discount_type === "NONE" ? 0 : values.discount_value,
        stock_quantity: values.stock_quantity,
        low_stock_threshold: values.low_stock_threshold,
        weight: values.weight,
        is_prepaid_only: values.is_prepaid_only,
        tagIds: uniqueTagIds,
      };

      if (editingProduct) {
        const res = await mutations.updateProduct.mutateAsync({
          id: editingProduct.id,
          dto: payload,
        });
        setEditingProduct(res.data);
        toast.success("Product updated");
      } else {
        const res = await mutations.createProduct.mutateAsync(payload);
        setEditingProduct(res.data);
        toast.success("Product created — you can now upload up to 8 images.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save product.",
      );
    }
  };

  const handleToggleProductStatus = async (product: Product) => {
    const nextStatus = product.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    try {
      await mutations.toggleStatus.mutateAsync({
        id: product.id,
        status: nextStatus,
      });
      toast.success(`Product ${nextStatus.toLowerCase()}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to toggle product status.",
      );
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await mutations.deleteProduct.mutateAsync(deleteTarget.id);
      toast.success("Product deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete product.",
      );
    }
  };

  const handleUploadProductImages = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (!shopId || !editingProduct) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const existingCount = editingProduct.productImages?.length || 0;
    if (existingCount + files.length > 8) {
      toast.error("Maximum 8 images allowed per product.");
      return;
    }

    const fd = new FormData();
    for (const f of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
        toast.error(`${f.name} must be JPEG, PNG, or WebP.`);
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        toast.error(`${f.name} exceeds the 5 MB limit.`);
        return;
      }
      fd.append("images", f);
    }

    setUploadingImage(true);
    try {
      const updated = await productService.uploadSellerProductImages(
        shopId,
        editingProduct.id,
        fd,
      );
      setEditingProduct(updated.data);
      refetch();
      toast.success("Images uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleSetPrimary = async (imageId: string) => {
    if (!shopId || !editingProduct) return;
    try {
      const updated = await productService.setPrimaryProductImage(
        shopId,
        editingProduct.id,
        imageId,
      );
      setEditingProduct(updated.data);
      refetch();
      toast.success("Primary thumbnail updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to set primary image.",
      );
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!shopId || !editingProduct) return;
    try {
      const updated = await productService.deleteProductImage(
        shopId,
        editingProduct.id,
        imageId,
      );
      setEditingProduct(updated.data);
      refetch();
      toast.success("Image removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove image.",
      );
    }
  };

  const products = productsRes?.data || [];
  const meta = productsRes?.meta;

  const columns: DataTableColumn<Product>[] = [
    {
      key: "name",
      header: "Product",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-xl border border-border-slate bg-surface-container-low overflow-hidden shrink-0">
            <SafeImage src={row.images[0]} alt={row.name} fill sizes="44px" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-on-surface truncate max-w-[220px]">
              {row.name}
            </p>
            <p className="text-xs text-text-muted">
              {row.primaryCategoryName || "Uncategorized"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "price",
      header: "Price",
      render: (row) => (
        <PriceTag
          price={row.finalPrice}
          compareAtPrice={row.finalPrice < row.price ? row.price : null}
          size="sm"
        />
      ),
    },
    {
      key: "stock",
      header: "Stock",
      render: (row) => (
        <span className="tabular-nums font-medium">{row.stock}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openEditModal(row)}
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleToggleProductStatus(row)}
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            className="text-status-danger hover:text-status-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Product Catalog
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Create and manage SKUs, inventory levels, promotional pricing, and
            up to 8 images per product.
          </p>
        </div>

        <Button
          type="button"
          variant="pill"
          onClick={openCreateModal}
          disabled={!shopId}
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </Button>
      </div>

      <div className="max-w-sm">
        <Input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search your catalog..."
        />
      </div>

      <DataTable
        data={products}
        columns={columns}
        keyExtractor={(row) => row.id}
        isLoading={shopLoading || isLoading}
        error={error instanceof Error ? error.message : null}
        onRetry={() => refetch()}
        emptyTitle="No products published yet"
        emptyDescription="Add your first product to make it discoverable on Marto."
        page={meta?.page || page}
        totalPages={meta?.totalPages || 1}
        totalItems={meta?.total}
        onPageChange={setPage}
      />

      {/* Product Create/Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-surface-midnight/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div
            className="
        w-full max-w-2xl
        max-h-[92vh] sm:max-h-[90vh]
        flex flex-col
        rounded-2xl sm:rounded-3xl
        border border-border-slate
        bg-surface-card
        shadow-[var(--shadow-level-3)]
        overflow-hidden
      "
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-border-slate shrink-0 bg-surface-card">
              <h2 className="font-display font-bold text-lg sm:text-xl text-on-surface truncate">
                {editingProduct
                  ? `Edit: ${editingProduct.name}`
                  : "Create New Product"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-xl text-text-muted hover:text-on-surface hover:bg-surface-page transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            {/* Scrollable Body */}
            <div
              className="
    flex-1 min-h-0 overflow-y-auto
    overscroll-contain
    px-5 sm:px-7 py-5
    space-y-6

    [scrollbar-width:thin]
    [scrollbar-color:var(--color-primary)_transparent]

    [&::-webkit-scrollbar]:w-[6px]
    [&::-webkit-scrollbar-track]:bg-transparent
    [&::-webkit-scrollbar-thumb]:rounded-full
    [&::-webkit-scrollbar-thumb]:bg-primary/30
    [&::-webkit-scrollbar-thumb:hover]:bg-primary/70
  "
            >
              <form
                id="product-form"
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Product Name */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-on-surface">
                      Product Name *
                    </label>
                    <Input {...register("name")} placeholder="Product title" />
                    {errors.name && (
                      <p className="text-xs text-status-danger">
                        {errors.name.message}
                      </p>
                    )}
                  </div>

                  {/* Category */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Product Category *
                    </label>
                    <select
                      {...register("primary_category_id", {
                        onChange: () => {
                          setValue("tagIds", [], {
                            shouldValidate: false,
                            shouldDirty: true,
                          });
                          clearErrors("tagIds");
                          setShowAllTags(false);
                        },
                      })}
                      className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
                    >
                      <option value="">Select platform category</option>
                      {primaryCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {errors.primary_category_id && (
                      <p className="text-xs text-status-danger">
                        {errors.primary_category_id.message}
                      </p>
                    )}
                  </div>

                  {/* Brand */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Brand
                    </label>
                    <Input
                      {...register("brand")}
                      placeholder="Optional brand name"
                    />
                  </div>

                  {/* Price */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Base Price (PKR) *
                    </label>
                    <Input
                      type="number"
                      step="1"
                      min={1}
                      {...register("price", { valueAsNumber: true })}
                    />
                    {errors.price && (
                      <p className="text-xs text-status-danger">
                        {errors.price.message}
                      </p>
                    )}
                  </div>

                  {/* Stock */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Stock Quantity *
                    </label>
                    <Input
                      type="number"
                      min={0}
                      {...register("stock_quantity", { valueAsNumber: true })}
                    />
                    {errors.stock_quantity && (
                      <p className="text-xs text-status-danger">
                        {errors.stock_quantity.message}
                      </p>
                    )}
                  </div>

                  {/* Discount Type */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Discount Type
                    </label>
                    <select
                      {...register("discount_type")}
                      className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface"
                    >
                      <option value="NONE">No Discount</option>
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FIXED">Fixed Amount (PKR)</option>
                    </select>
                  </div>

                  {discountType !== "NONE" && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-on-surface">
                        Discount Value
                      </label>
                      <Input
                        type="number"
                        min={0}
                        {...register("discount_value", { valueAsNumber: true })}
                      />
                    </div>
                  )}

                  {/* Description */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-on-surface">
                      Description
                    </label>
                    <textarea
                      {...register("description")}
                      rows={3}
                      className="w-full rounded-lg border border-border-slate bg-surface-card px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary-container resize-none"
                    />
                  </div>

                  {/* Product Tags */}
                  <div className="space-y-2.5 sm:col-span-2 rounded-2xl border border-border-slate bg-surface-page/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Tags className="w-4 h-4 text-primary" />
                        <label className="text-xs font-semibold text-on-surface">
                          Product Tags *
                        </label>
                      </div>
                      {hasAvailableTags && (
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            selectedTagIds.length >= 1
                              ? "text-primary"
                              : "text-text-muted"
                          }`}
                        >
                          Selected: {selectedTagIds.length} / 5 (min 1)
                        </span>
                      )}
                    </div>

                    {!selectedCategoryId ? (
                      <div className="rounded-xl border border-dashed border-border-slate bg-surface-card/70 px-4 py-3 text-xs text-text-muted">
                        Please select Product Category
                      </div>
                    ) : isTagsLoading ? (
                      <div className="flex items-center gap-2 py-2 text-xs text-text-muted">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                        <span>Loading tags for selected category...</span>
                      </div>
                    ) : availableTagsErrorMessage ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-status-danger/30 bg-status-danger/5 px-3.5 py-2.5 text-xs text-status-danger">
                        <span className="inline-flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{availableTagsErrorMessage}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => refetchAvailableTags()}
                          className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      </div>
                    ) : hasNoAvailableTags ? (
                      <div className="rounded-xl border border-dashed border-border-slate bg-surface-card/70 px-4 py-3 space-y-1 text-xs">
                        <p className="font-semibold text-on-surface">
                          No active product tags are assigned to this category
                          yet.
                        </p>
                        <p className="text-text-muted">
                          A Super Admin needs to assign active tags to this
                          category before products can be created under it.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap gap-2">
                          {visibleTags.map((tag) => {
                            const isSelected = selectedTagIds.includes(tag.id);
                            const isLimitReached =
                              !isSelected && selectedTagIds.length >= 5;
                            return (
                              <button
                                key={tag.id}
                                type="button"
                                disabled={isLimitReached}
                                onClick={() => handleToggleTag(tag.id)}
                                aria-pressed={isSelected}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                                  isSelected
                                    ? "bg-primary-container text-on-primary border-primary-container cursor-pointer"
                                    : isLimitReached
                                      ? "bg-surface-container-low text-text-muted border-border-slate opacity-50 cursor-not-allowed"
                                      : "bg-surface-card text-on-surface border-border-slate hover:border-primary cursor-pointer"
                                }`}
                              >
                                {isSelected && (
                                  <Check className="w-3 h-3 shrink-0" />
                                )}
                                <span>{tag.name}</span>
                              </button>
                            );
                          })}
                        </div>

                        {hiddenSelectedTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-text-muted">
                            <span>Also selected:</span>
                            {hiddenSelectedTags.map((tag) => (
                              <button
                                key={tag.id}
                                type="button"
                                onClick={() => handleToggleTag(tag.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-container/15 text-primary font-medium cursor-pointer hover:bg-primary-container/25"
                              >
                                <span>{tag.name}</span>
                                <X className="w-2.5 h-2.5" />
                              </button>
                            ))}
                          </div>
                        )}

                        {unavailableSelectedTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                            <span>
                              Unavailable for current category (click to
                              remove):
                            </span>
                            {unavailableSelectedTags.map((tag) => (
                              <button
                                key={tag.id}
                                type="button"
                                onClick={() => handleToggleTag(tag.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 font-medium cursor-pointer hover:bg-amber-500/30"
                              >
                                <span>{tag.name}</span>
                                <X className="w-2.5 h-2.5" />
                              </button>
                            ))}
                          </div>
                        )}

                        {hasMoreTags && (
                          <div>
                            <button
                              type="button"
                              onClick={() => setShowAllTags((prev) => !prev)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                            >
                              {showAllTags ? (
                                <>
                                  <span>Show Less</span>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </>
                              ) : (
                                <>
                                  <span>
                                    View More ({cappedAvailableTags.length - 5}{" "}
                                    more)
                                  </span>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {hasAvailableTags && errors.tagIds && (
                      <p className="text-xs text-status-danger">
                        {errors.tagIds.message ||
                          "Select between 1 and 5 product tags."}
                      </p>
                    )}
                  </div>

                  {/* Shop Collections */}
                  {shopCollections.length > 0 && (
                    <div className="space-y-2 sm:col-span-2">
                      <label className="text-xs font-semibold text-on-surface">
                        Shop Collections
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {shopCollections.map((col) => {
                          const checked = selectedCollectionIds.includes(
                            col.id,
                          );
                          return (
                            <button
                              key={col.id}
                              type="button"
                              onClick={() => {
                                const next = checked
                                  ? selectedCollectionIds.filter(
                                      (id) => id !== col.id,
                                    )
                                  : [...selectedCollectionIds, col.id];
                                setValue("shop_category_ids", next);
                              }}
                              className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                                checked
                                  ? "bg-primary-container text-on-primary border-primary-container"
                                  : "bg-surface-page text-on-surface border-border-slate"
                              }`}
                            >
                              {col.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Prepaid Only */}
                  <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-medium text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      {...register("is_prepaid_only")}
                      className="rounded"
                    />
                    <span>
                      Require prepaid payment (disable Cash on Delivery for this
                      item)
                    </span>
                  </label>
                </div>
              </form>

              {/* Product Gallery (only when editing) */}
              {editingProduct && (
                <div className="border-t border-border-slate pt-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-semibold text-sm text-on-surface">
                        Product Gallery (
                        {editingProduct.productImages?.length || 0}/8)
                      </h3>
                      <p className="text-xs text-text-muted">
                        JPEG, PNG, or WebP up to 5 MB each.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-page border border-border-slate hover:border-primary text-xs font-semibold text-on-surface cursor-pointer transition-colors">
                      {uploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5 text-primary" />
                      )}
                      <span>Upload Images</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleUploadProductImages}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {editingProduct.productImages &&
                    editingProduct.productImages.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                        {editingProduct.productImages.map((img) => (
                          <div
                            key={img.id}
                            className="relative aspect-square rounded-xl border border-border-slate bg-surface-container-low overflow-hidden group"
                          >
                            <SafeImage
                              src={img.url}
                              alt="Product image"
                              fill
                              sizes="140px"
                            />
                            <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1 bg-surface-midnight/75 rounded-lg p-1 text-white">
                              <button
                                type="button"
                                onClick={() => handleSetPrimary(img.id)}
                                title={
                                  img.is_primary
                                    ? "Primary image"
                                    : "Set as primary"
                                }
                                className="p-1 rounded hover:bg-white/15 cursor-pointer"
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    img.is_primary
                                      ? "fill-amber-400 text-amber-400"
                                      : "text-white"
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteImage(img.id)}
                                aria-label="Delete image"
                                className="p-1 rounded hover:bg-rose-500/40 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="flex items-center justify-end gap-2.5 px-5 sm:px-7 py-4 border-t border-border-slate bg-surface-card shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Close
              </Button>
              <Button
                type="submit"
                form="product-form"
                variant="pill"
                disabled={
                  isSubmitting ||
                  isTagsLoading ||
                  Boolean(availableTagsErrorMessage) ||
                  hasNoAvailableTags
                }
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {editingProduct ? "Save Changes" : "Create Product"}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Product?"
        description={`Are you sure you want to remove "${deleteTarget?.name || ""}"? This cannot be undone.`}
        confirmLabel="Delete Product"
        variant="destructive"
        isLoading={mutations.deleteProduct.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
