"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus,
  Pencil,
  Trash2,
  Power,
  Loader2,
  Tags,
  Upload,
  X,
  Image as ImageIcon,
  RotateCcw,
  Search,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  useAdminPlatformCategories,
  useAdminSellerCollections,
  useActiveShopCategories,
  useAdminCategoryMutations,
} from "@/hooks/queries/useMarketplaceQueries";
import { categoryFormSchema, createShopCategorySchema } from "@/lib/schemas";
import { ApiError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { AdminCategorySortBy, Category, SellerCategory } from "@/types";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SafeImage } from "@/components/ui/SafeImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const PAGE_LIMIT = 10;

const SORT_FIELD_LABELS: Record<AdminCategorySortBy, string> = {
  sort_order: "Sort Order",
  name: "Name",
  created_at: "Created Date",
  updated_at: "Updated Date",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getErrorInfo(
  err: unknown,
  fallback: string,
): { statusCode?: number; message: string } {
  if (err instanceof ApiError) {
    return { statusCode: err.statusCode, message: err.message || fallback };
  }
  if (err && typeof err === "object") {
    const obj = err as {
      statusCode?: unknown;
      status?: unknown;
      message?: unknown;
    };
    const statusCode =
      typeof obj.statusCode === "number"
        ? obj.statusCode
        : typeof obj.status === "number"
          ? obj.status
          : undefined;
    const message =
      typeof obj.message === "string" && obj.message.trim()
        ? obj.message
        : fallback;
    return { statusCode, message };
  }
  if (err instanceof Error) {
    return { message: err.message || fallback };
  }
  return { message: fallback };
}

type CategoryFormValues = z.infer<typeof categoryFormSchema>;
type ShopCategoryFormValues = z.infer<typeof createShopCategorySchema>;

export function AdminCategoriesManager() {
  const [activeTab, setActiveTab] = useState<
    "product" | "shop" | "seller_collections"
  >("product");

  // Platform Product Categories query state
  const [productPage, setProductPage] = useState(1);
  const [productSearchInput, setProductSearchInput] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [productSortBy, setProductSortBy] =
    useState<AdminCategorySortBy>("sort_order");
  const [productSortOrder, setProductSortOrder] = useState<"ASC" | "DESC">(
    "ASC",
  );

  // Seller Collections Audit query state
  const [sellerPage, setSellerPage] = useState(1);
  const [sellerSearchInput, setSellerSearchInput] = useState("");
  const [sellerSearch, setSellerSearch] = useState("");
  const [sellerSortBy, setSellerSortBy] =
    useState<AdminCategorySortBy>("created_at");
  const [sellerSortOrder, setSellerSortOrder] = useState<"ASC" | "DESC">(
    "DESC",
  );

  // Debounce product category search
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = productSearchInput.trim();
      setProductSearch((prev) => {
        if (prev !== trimmed) {
          setProductPage(1);
        }
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [productSearchInput]);

  // Debounce seller collections search
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = sellerSearchInput.trim();
      setSellerSearch((prev) => {
        if (prev !== trimmed) {
          setSellerPage(1);
        }
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [sellerSearchInput]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"product" | "shop">("product");
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: "product" | "seller_collection";
    id: string;
    name: string;
  } | null>(null);

  // Queries
  const {
    data: productCatsRes,
    isLoading: catsLoading,
    isFetching: catsFetching,
    error: catsError,
    refetch: refetchCats,
  } = useAdminPlatformCategories({
    page: productPage,
    limit: PAGE_LIMIT,
    search: productSearch || undefined,
    sortBy: productSortBy,
    sortOrder: productSortOrder,
  });

  const { data: parentCatsRes } = useAdminPlatformCategories(
    { page: 1, limit: 100, sortBy: "name", sortOrder: "ASC" },
    modalOpen && modalMode === "product",
  );

  const {
    data: shopCatsRes,
    isLoading: shopCatsLoading,
    isFetching: shopCatsFetching,
    error: shopCatsError,
    refetch: refetchShopCats,
  } = useActiveShopCategories();

  const {
    data: sellerColsRes,
    isLoading: colsLoading,
    isFetching: colsFetching,
    error: colsError,
    refetch: refetchCols,
  } = useAdminSellerCollections({
    page: sellerPage,
    limit: PAGE_LIMIT,
    search: sellerSearch || undefined,
    sortBy: sellerSortBy,
    sortOrder: sellerSortOrder,
  });

  const mutations = useAdminCategoryMutations();

  useEffect(() => {
    if (!selectedImageFile) {
      setPreviewObjectUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedImageFile);
    setPreviewObjectUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedImageFile]);

  const productForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
      description: "",
      parent_id: "",
      sort_order: 0,
      image_url: "",
    },
  });

  const shopForm = useForm<ShopCategoryFormValues>({
    resolver: zodResolver(createShopCategorySchema),
    defaultValues: { name: "", description: "" },
  });

  const resetImageState = () => {
    setSelectedImageFile(null);
    setRemoveExistingImage(false);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingCat(null);
    setModalError(null);
    resetImageState();
  };

  const openCreate = (mode: "product" | "shop") => {
    setModalMode(mode);
    setEditingCat(null);
    setModalError(null);
    resetImageState();
    if (mode === "shop") {
      shopForm.reset({ name: "", description: "" });
    } else {
      productForm.reset({
        name: "",
        description: "",
        parent_id: "",
        sort_order: 0,
        image_url: "",
      });
    }
    setModalOpen(true);
  };

  const openEditProductCat = (cat: Category) => {
    setModalMode("product");
    setEditingCat(cat);
    setModalError(null);
    resetImageState();
    productForm.reset({
      name: cat.name,
      description: cat.description || "",
      parent_id: cat.parent_id || "",
      sort_order: cat.sort_order ?? 0,
      image_url: "",
    });
    setModalOpen(true);
  };

  const handleImageFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
      )
    ) {
      const msg =
        "Unsupported image format. Please choose a JPEG, PNG, or WebP file.";
      setImageError(msg);
      toast.error(msg);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const msg = "Image exceeds the 5 MB maximum file size.";
      setImageError(msg);
      toast.error(msg);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setImageError(null);
    setSelectedImageFile(file);
    setRemoveExistingImage(false);
  };

  const handleClearSelectedFile = () => {
    setSelectedImageFile(null);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleMarkRemoveExistingImage = () => {
    setSelectedImageFile(null);
    setRemoveExistingImage(true);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const onSubmitProductCategory = async (values: CategoryFormValues) => {
    setModalError(null);
    try {
      const cleanParentId = values.parent_id?.trim()
        ? values.parent_id.trim()
        : undefined;

      if (editingCat) {
        await mutations.updateProductCategory.mutateAsync({
          id: editingCat.id,
          dto: {
            name: values.name,
            description: values.description?.trim() || undefined,
            parent_id: cleanParentId,
            sort_order: values.sort_order,
            ...(selectedImageFile
              ? { image: selectedImageFile }
              : removeExistingImage
                ? { remove_image: true }
                : {}),
          },
        });
        toast.success("Product category updated");
      } else {
        await mutations.createProductCategory.mutateAsync({
          name: values.name,
          description: values.description?.trim() || undefined,
          parent_id: cleanParentId,
          sort_order: values.sort_order,
          ...(selectedImageFile ? { image: selectedImageFile } : {}),
        });
        toast.success("Product category created");
      }
      closeModal();
    } catch (err) {
      const { statusCode, message } = getErrorInfo(
        err,
        "Failed to save category.",
      );
      if (statusCode === 409) {
        productForm.setError("name", { message });
      }
      setModalError(message);
      toast.error(message);
    }
  };

  const onSubmitShopCategory = async (values: ShopCategoryFormValues) => {
    setModalError(null);
    try {
      await mutations.createShopCategory.mutateAsync({
        name: values.name,
        description: values.description?.trim() || undefined,
      });
      toast.success("Shop onboarding category created");
      closeModal();
    } catch (err) {
      const { statusCode, message } = getErrorInfo(
        err,
        "Failed to create shop category.",
      );
      if (statusCode === 409) {
        const conflictMsg =
          message || "A shop category with this name already exists.";
        shopForm.setError("name", { message: conflictMsg });
        setModalError(conflictMsg);
        toast.error(conflictMsg);
      } else if (statusCode === 401 || statusCode === 403) {
        const authMsg =
          statusCode === 403
            ? "Super Admin privileges are required to create shop onboarding categories."
            : "Your session has expired. Please sign in again as Super Admin.";
        setModalError(authMsg);
        toast.error(authMsg);
      } else {
        setModalError(message);
        toast.error(message);
      }
    }
  };

  const handleToggleProductCatStatus = async (cat: Category) => {
    const next = cat.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    try {
      await mutations.updateProductCategoryStatus.mutateAsync({
        id: cat.id,
        status: next,
      });
      toast.success(`Category ${next.toLowerCase()}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status.",
      );
    }
  };

  const handleToggleSellerColStatus = async (col: SellerCategory) => {
    const next = col.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    try {
      await mutations.moderateSellerCollectionStatus.mutateAsync({
        id: col.id,
        status: next,
      });
      toast.success(`Seller collection ${next.toLowerCase()}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to moderate collection.",
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === "product") {
        await mutations.deleteProductCategory.mutateAsync(deleteTarget.id);
      } else {
        await mutations.deleteSellerCollection.mutateAsync(deleteTarget.id);
      }
      toast.success("Category deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const handleSortProductColumn = (colKey: string) => {
    if (
      colKey !== "name" &&
      colKey !== "sort_order" &&
      colKey !== "created_at" &&
      colKey !== "updated_at"
    ) {
      return;
    }
    const nextField: AdminCategorySortBy = colKey;
    if (productSortBy === nextField) {
      setProductSortOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"));
    } else {
      setProductSortBy(nextField);
      setProductSortOrder(
        nextField === "created_at" || nextField === "updated_at"
          ? "DESC"
          : "ASC",
      );
    }
    setProductPage(1);
  };

  const handleSortSellerColumn = (colKey: string) => {
    if (
      colKey !== "name" &&
      colKey !== "sort_order" &&
      colKey !== "created_at" &&
      colKey !== "updated_at"
    ) {
      return;
    }
    const nextField: AdminCategorySortBy = colKey;
    if (sellerSortBy === nextField) {
      setSellerSortOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"));
    } else {
      setSellerSortBy(nextField);
      setSellerSortOrder(
        nextField === "created_at" || nextField === "updated_at"
          ? "DESC"
          : "ASC",
      );
    }
    setSellerPage(1);
  };

  const productCategories = productCatsRes?.data || [];
  const productCatsMeta = productCatsRes?.meta;
  const parentCategoryOptions = parentCatsRes?.data || productCategories;

  const shopCategories = shopCatsRes?.data || [];

  const sellerCollections = sellerColsRes?.data || [];
  const sellerColsMeta = sellerColsRes?.meta;

  const productColumns: DataTableColumn<Category>[] = [
    {
      key: "name",
      header: "Category",
      sortable: true,
      render: (row) => {
        const thumbUrl = row.image_url || row.image || null;
        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-border-slate bg-surface-container-low shrink-0">
              <SafeImage
                key={thumbUrl || row.id}
                src={thumbUrl}
                alt={row.name}
                fill
                sizes="40px"
                className="object-cover"
                fallbackIcon={
                  <ImageIcon className="w-4 h-4 text-text-muted opacity-50" />
                }
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <p className="font-semibold text-on-surface truncate">
                  {row.name}
                </p>
                {row.parent?.name && (
                  <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-container-low text-text-muted">
                    {row.parent.name}
                  </span>
                )}
              </div>
              {row.description && (
                <p className="text-xs text-text-muted line-clamp-1">
                  {row.description}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "sort_order",
      header: "Order",
      sortable: true,
      render: (row) => (
        <span className="tabular-nums text-text-muted">
          {row.sort_order ?? 0}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.created_at)}
        </span>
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
          <Link
            href={`/admin/product-tags?tab=assignments&categoryId=${encodeURIComponent(row.id)}`}
            title="Assign product tags to this category"
            className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-xs font-semibold text-primary hover:bg-surface-container-low transition-colors"
          >
            <Tags className="w-3.5 h-3.5" />
            <span>Tags</span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openEditProductCat(row)}
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleToggleProductCatStatus(row)}
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setDeleteTarget({ type: "product", id: row.id, name: row.name })
            }
            className="text-status-danger hover:text-status-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const sellerColColumns: DataTableColumn<SellerCategory>[] = [
    {
      key: "name",
      header: "Collection",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-on-surface truncate">{row.name}</p>
          <p className="text-xs text-text-muted truncate">
            {row.shop?.name || "Merchant Shop"}
          </p>
        </div>
      ),
    },
    {
      key: "sort_order",
      header: "Order",
      sortable: true,
      render: (row) => (
        <span className="tabular-nums text-text-muted">
          {row.sort_order ?? 0}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.created_at)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Moderation",
      align: "right",
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleToggleSellerColStatus(row)}
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setDeleteTarget({
                type: "seller_collection",
                id: row.id,
                name: row.name,
              })
            }
            className="text-status-danger hover:text-status-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const productTotalCount = productCatsMeta?.total ?? productCategories.length;
  const sellerTotalCount = sellerColsMeta?.total ?? sellerCollections.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Marketplace Taxonomy Governance
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Manage platform-wide product categories, merchant onboarding types,
            and seller collections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/product-tags"
            className="inline-flex items-center gap-1.5 h-11 px-4 rounded-lg border border-border-slate bg-surface-card text-sm font-semibold text-on-surface hover:bg-surface-page transition-colors"
          >
            <Tags className="w-4 h-4 text-primary" />
            <span>Product Tags</span>
          </Link>
          {activeTab === "shop" ? (
            <Button
              type="button"
              variant="pill"
              onClick={() => openCreate("shop")}
            >
              <Plus className="w-4 h-4" />
              <span>New Shop Category</span>
            </Button>
          ) : activeTab === "product" ? (
            <Button
              type="button"
              variant="pill"
              onClick={() => openCreate("product")}
            >
              <Plus className="w-4 h-4" />
              <span>New Product Category</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-slate pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("product")}
          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            activeTab === "product"
              ? "bg-primary-container text-on-primary"
              : "bg-surface-card border border-border-slate text-on-surface"
          }`}
        >
          Platform Product Categories ({productTotalCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("shop")}
          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            activeTab === "shop"
              ? "bg-primary-container text-on-primary"
              : "bg-surface-card border border-border-slate text-on-surface"
          }`}
        >
          Shop Onboarding Categories ({shopCategories.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("seller_collections")}
          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            activeTab === "seller_collections"
              ? "bg-primary-container text-on-primary"
              : "bg-surface-card border border-border-slate text-on-surface"
          }`}
        >
          Seller Collections Audit ({sellerTotalCount})
        </button>
      </div>

      {activeTab === "product" && (
        <div className="space-y-4">
          {/* Search & Sort Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                value={productSearchInput}
                onChange={(e) => setProductSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const trimmed = productSearchInput.trim();
                    setProductSearch(trimmed);
                    setProductPage(1);
                  } else if (e.key === "Escape" && productSearchInput) {
                    setProductSearchInput("");
                    setProductSearch("");
                    setProductPage(1);
                  }
                }}
                placeholder="Search platform categories..."
                aria-label="Search platform product categories"
                className="pl-9 pr-9"
              />
              {productSearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setProductSearchInput("");
                    setProductSearch("");
                    setProductPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-text-muted hover:text-on-surface cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label
                htmlFor="product-cat-sort-by"
                className="text-xs font-medium text-text-muted whitespace-nowrap"
              >
                Sort by
              </label>
              <select
                id="product-cat-sort-by"
                value={productSortBy}
                onChange={(e) => {
                  const nextField = e.target.value as AdminCategorySortBy;
                  setProductSortBy(nextField);
                  setProductPage(1);
                }}
                className="h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-semibold text-on-surface"
              >
                {(Object.keys(SORT_FIELD_LABELS) as AdminCategorySortBy[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {SORT_FIELD_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setProductSortOrder((prev) =>
                    prev === "ASC" ? "DESC" : "ASC",
                  );
                  setProductPage(1);
                }}
                aria-label={`Sort direction: ${productSortOrder}`}
                className="h-10 px-3 text-xs font-semibold"
              >
                {productSortOrder === "ASC" ? (
                  <ArrowUp className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5" />
                )}
                <span>{productSortOrder}</span>
              </Button>
            </div>
          </div>

          <DataTable
            data={productCategories}
            columns={productColumns}
            keyExtractor={(row) => row.id}
            isLoading={catsLoading}
            isFetching={catsFetching}
            error={
              catsError instanceof Error
                ? catsError.message
                : catsError
                  ? "Failed to load platform categories."
                  : null
            }
            onRetry={() => refetchCats()}
            page={productCatsMeta?.page ?? productPage}
            totalPages={productCatsMeta?.totalPages ?? 1}
            totalItems={productCatsMeta?.total}
            hasPreviousPage={productCatsMeta?.hasPreviousPage}
            hasNextPage={productCatsMeta?.hasNextPage}
            onPageChange={setProductPage}
            sortBy={productSortBy}
            sortOrder={productSortOrder}
            onSort={handleSortProductColumn}
            emptyTitle={
              productSearch
                ? "No matching product categories"
                : "No platform product categories"
            }
            emptyDescription={
              productSearch
                ? `No platform categories matched "${productSearch}". Try a different keyword or clear the search filter.`
                : "Create global categories for sellers to classify their products."
            }
          />
        </div>
      )}

      {activeTab === "shop" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-text-muted">
              Active marketplace shop categories displayed during merchant
              onboarding.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={shopCatsFetching}
              onClick={() => refetchShopCats()}
              className="h-9 self-start sm:self-auto"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${shopCatsFetching ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </Button>
          </div>

          <DataTable
            data={shopCategories}
            columns={[
              {
                key: "name",
                header: "Shop Type",
                render: (row) => (
                  <div className="min-w-0">
                    <p className="font-semibold text-on-surface">{row.name}</p>
                    {row.slug && (
                      <p className="text-xs text-text-muted">{row.slug}</p>
                    )}
                  </div>
                ),
              },
              {
                key: "description",
                header: "Description",
                render: (row) => (
                  <span className="text-sm text-text-muted">
                    {row.description || "—"}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <StatusBadge status={row.status || "ACTIVE"} />
                ),
              },
            ]}
            keyExtractor={(row) => row.id}
            isLoading={shopCatsLoading}
            isFetching={shopCatsFetching}
            error={
              shopCatsError instanceof Error
                ? shopCatsError.message
                : shopCatsError
                  ? "Failed to load active shop categories."
                  : null
            }
            onRetry={() => refetchShopCats()}
            emptyTitle="No active shop categories"
            emptyDescription="Add categories shown during merchant onboarding."
          />
        </div>
      )}

      {activeTab === "seller_collections" && (
        <div className="space-y-4">
          {/* Search & Sort Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                value={sellerSearchInput}
                onChange={(e) => setSellerSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const trimmed = sellerSearchInput.trim();
                    setSellerSearch(trimmed);
                    setSellerPage(1);
                  } else if (e.key === "Escape" && sellerSearchInput) {
                    setSellerSearchInput("");
                    setSellerSearch("");
                    setSellerPage(1);
                  }
                }}
                placeholder="Search seller collections..."
                aria-label="Search seller collections"
                className="pl-9 pr-9"
              />
              {sellerSearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSellerSearchInput("");
                    setSellerSearch("");
                    setSellerPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-text-muted hover:text-on-surface cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label
                htmlFor="seller-col-sort-by"
                className="text-xs font-medium text-text-muted whitespace-nowrap"
              >
                Sort by
              </label>
              <select
                id="seller-col-sort-by"
                value={sellerSortBy}
                onChange={(e) => {
                  const nextField = e.target.value as AdminCategorySortBy;
                  setSellerSortBy(nextField);
                  setSellerPage(1);
                }}
                className="h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-semibold text-on-surface"
              >
                {(Object.keys(SORT_FIELD_LABELS) as AdminCategorySortBy[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {SORT_FIELD_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSellerSortOrder((prev) =>
                    prev === "ASC" ? "DESC" : "ASC",
                  );
                  setSellerPage(1);
                }}
                aria-label={`Sort direction: ${sellerSortOrder}`}
                className="h-10 px-3 text-xs font-semibold"
              >
                {sellerSortOrder === "ASC" ? (
                  <ArrowUp className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5" />
                )}
                <span>{sellerSortOrder}</span>
              </Button>
            </div>
          </div>

          <DataTable
            data={sellerCollections}
            columns={sellerColColumns}
            keyExtractor={(row) => row.id}
            isLoading={colsLoading}
            isFetching={colsFetching}
            error={
              colsError instanceof Error
                ? colsError.message
                : colsError
                  ? "Failed to load seller collections."
                  : null
            }
            onRetry={() => refetchCols()}
            page={sellerColsMeta?.page ?? sellerPage}
            totalPages={sellerColsMeta?.totalPages ?? 1}
            totalItems={sellerColsMeta?.total}
            hasPreviousPage={sellerColsMeta?.hasPreviousPage}
            hasNextPage={sellerColsMeta?.hasNextPage}
            onPageChange={setSellerPage}
            sortBy={sellerSortBy}
            sortOrder={sellerSortOrder}
            onSort={handleSortSellerColumn}
            emptyTitle={
              sellerSearch
                ? "No matching seller collections"
                : "No seller collections to moderate"
            }
            emptyDescription={
              sellerSearch
                ? `No seller collections matched "${sellerSearch}". Try a different keyword or clear the search filter.`
                : "Custom shop collections created by merchants appear here."
            }
          />
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-on-surface">
                  {modalMode === "shop"
                    ? "New Shop Onboarding Category"
                    : editingCat
                      ? "Edit Product Category"
                      : "Create Product Category"}
                </h2>
                {modalMode === "shop" && (
                  <p className="text-xs text-text-muted mt-0.5">
                    Create a top-level merchant shop category shown during
                    seller onboarding.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-page cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-status-danger/30 bg-status-danger/10 px-3 py-2.5 text-xs text-status-danger"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            {modalMode === "shop" ? (
              <form
                onSubmit={shopForm.handleSubmit(onSubmitShopCategory)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-on-surface">
                      Name *
                    </label>
                    <span className="text-[11px] text-text-muted">
                      Max 150 chars
                    </span>
                  </div>
                  <Input
                    {...shopForm.register("name")}
                    maxLength={150}
                    placeholder="e.g. Fashion & Apparel"
                  />
                  {shopForm.formState.errors.name && (
                    <p className="text-xs text-status-danger">
                      {shopForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">
                    Description (Optional)
                  </label>
                  <textarea
                    {...shopForm.register("description")}
                    rows={3}
                    placeholder="Brief description of merchants who fall under this shop type..."
                    className="w-full rounded-lg border border-border-slate bg-surface-card px-3 py-2 text-sm text-on-surface"
                  />
                  {shopForm.formState.errors.description && (
                    <p className="text-xs text-status-danger">
                      {shopForm.formState.errors.description.message}
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={closeModal}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="pill"
                    disabled={shopForm.formState.isSubmitting}
                  >
                    {shopForm.formState.isSubmitting && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    <span>Create Shop Category</span>
                  </Button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={productForm.handleSubmit(onSubmitProductCategory)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-on-surface">
                      Name *
                    </label>
                    <span className="text-[11px] text-text-muted">
                      Max 150 chars
                    </span>
                  </div>
                  <Input
                    {...productForm.register("name")}
                    maxLength={150}
                    placeholder="Category name"
                  />
                  {productForm.formState.errors.name && (
                    <p className="text-xs text-status-danger">
                      {productForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">
                    Description
                  </label>
                  <textarea
                    {...productForm.register("description")}
                    rows={2}
                    className="w-full rounded-lg border border-border-slate bg-surface-card px-3 py-2 text-sm text-on-surface"
                  />
                  {productForm.formState.errors.description && (
                    <p className="text-xs text-status-danger">
                      {productForm.formState.errors.description.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Parent Category
                    </label>
                    <select
                      {...productForm.register("parent_id")}
                      className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface"
                    >
                      <option value="">Root Level</option>
                      {parentCategoryOptions
                        .filter((c) => c.id !== editingCat?.id)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">
                      Sort Order
                    </label>
                    <Input
                      type="number"
                      min={0}
                      {...productForm.register("sort_order", {
                        valueAsNumber: true,
                      })}
                    />
                    {productForm.formState.errors.sort_order && (
                      <p className="text-xs text-status-danger">
                        {productForm.formState.errors.sort_order.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* Category Image Upload */}
                {(() => {
                  const existingImageUrl =
                    editingCat?.image_url || editingCat?.image || null;
                  const activePreviewUrl =
                    previewObjectUrl ||
                    (!removeExistingImage ? existingImageUrl : null);

                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-on-surface">
                          Category Image (Optional)
                        </label>
                        <span className="text-[11px] text-text-muted">
                          JPEG, PNG, WebP · Max 5 MB
                        </span>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageFileChange}
                        className="hidden"
                      />

                      {activePreviewUrl ? (
                        <div className="flex items-center gap-3 p-3 rounded-xl border border-border-slate bg-surface-page">
                          <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-border-slate bg-surface-container-low shrink-0">
                            <SafeImage
                              key={activePreviewUrl}
                              src={activePreviewUrl}
                              alt={editingCat?.name || "Category preview"}
                              fill
                              sizes="64px"
                              className="object-cover"
                              fallbackIcon={
                                <ImageIcon className="w-5 h-5 text-text-muted opacity-50" />
                              }
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            {selectedImageFile ? (
                              <div>
                                <p className="text-xs font-semibold text-on-surface truncate">
                                  {selectedImageFile.name}
                                </p>
                                <p className="text-[11px] text-text-muted">
                                  {formatFileSize(selectedImageFile.size)} ·
                                  Ready to upload
                                </p>
                              </div>
                            ) : (
                              <div>
                                <p className="text-xs font-semibold text-on-surface">
                                  Current category image
                                </p>
                                <p className="text-[11px] text-text-muted">
                                  Replace or remove this image before saving
                                </p>
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => fileInputRef.current?.click()}
                                className="h-7 px-2.5 text-xs"
                              >
                                <Upload className="w-3 h-3" />
                                <span>
                                  {selectedImageFile || existingImageUrl
                                    ? "Replace"
                                    : "Choose"}
                                </span>
                              </Button>
                              {selectedImageFile ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={handleClearSelectedFile}
                                  className="h-7 px-2 text-xs text-text-muted hover:text-on-surface"
                                >
                                  <X className="w-3 h-3" />
                                  <span>
                                    {existingImageUrl
                                      ? "Keep Existing"
                                      : "Clear"}
                                  </span>
                                </Button>
                              ) : existingImageUrl ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={handleMarkRemoveExistingImage}
                                  className="h-7 px-2 text-xs text-status-danger hover:text-status-danger"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border-slate bg-surface-page p-4 text-center space-y-2">
                          {removeExistingImage && existingImageUrl ? (
                            <>
                              <p className="text-xs font-medium text-status-danger">
                                Existing image will be removed on save.
                              </p>
                              <div className="flex flex-wrap items-center justify-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="h-8 text-xs"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload Replacement</span>
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setRemoveExistingImage(false)}
                                  className="h-8 text-xs"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Undo Remove</span>
                                </Button>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="mx-auto w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-text-muted">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                              <div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="h-8 text-xs"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload Image</span>
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {imageError && (
                        <p className="text-xs text-status-danger">
                          {imageError}
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={closeModal}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="pill"
                    disabled={productForm.formState.isSubmitting}
                  >
                    {productForm.formState.isSubmitting && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    <span>Save</span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Category?"
        description={`Are you sure you want to remove "${deleteTarget?.name || ""}"?`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={
          mutations.deleteProductCategory.isPending ||
          mutations.deleteSellerCollection.isPending
        }
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
