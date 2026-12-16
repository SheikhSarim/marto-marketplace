"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Package,
  Eye,
  X,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Tags,
  CheckCircle2,
  Ban,
  Trash2,
  Store,
  Building2,
  Star,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import {
  useAdminProducts,
  useAdminProductDetail,
  useAdminProductMutations,
  useAdminPlatformCategories,
  useAdminSellerCollections,
  useAdminProductTags,
} from "@/hooks/queries/useMarketplaceQueries";
import {
  AdminModerationProductStatus,
  AdminProductQueryParams,
  AdminProductSortBy,
  Product,
  ProductAvailability,
  ProductStatus,
} from "@/types";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { SafeImage } from "@/components/ui/SafeImage";
import { PriceTag } from "@/components/ui/PriceTag";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDate, formatDateTime, formatPKR } from "@/lib/format";

const STATUS_OPTIONS: Array<{ value: ProductStatus | ""; label: string }> = [
  { value: "", label: "All Statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "DRAFT", label: "Draft" },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
  { value: "DISABLED", label: "Disabled" },
  { value: "REMOVED", label: "Removed" },
];

const AVAILABILITY_OPTIONS: Array<{
  value: ProductAvailability | "";
  label: string;
}> = [
  { value: "", label: "All Availability" },
  { value: "IN_STOCK", label: "In Stock" },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
];

const SORT_OPTIONS: Array<{ value: AdminProductSortBy; label: string }> = [
  { value: "product.created_at", label: "Newest Created" },
  { value: "product.updated_at", label: "Recently Updated" },
  { value: "product.final_price", label: "Final Price" },
  { value: "product.name", label: "Product Name" },
  { value: "product.stock_quantity", label: "Stock Quantity" },
  { value: "product.sold_count", label: "Sold Count" },
  { value: "product.rating_avg", label: "Average Rating" },
];

function extractResponseMessage(res: unknown, fallback: string): string {
  if (typeof res === "string" && res.trim()) return res.trim();
  if (res && typeof res === "object") {
    const obj = res as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message.trim()) {
      return obj.message.trim();
    }
  }
  return fallback;
}

function formatRemovalActor(removedBy?: "SELLER" | "ADMIN" | null): string | null {
  if (!removedBy) return null;
  if (removedBy === "SELLER") return "Removed by Seller";
  if (removedBy === "ADMIN") return "Removed by Admin";
  return null;
}

function formatDisabledActor(disabledBy?: string | null): string | null {
  if (!disabledBy || !disabledBy.trim()) return null;
  const normalized = disabledBy.trim().toUpperCase();
  if (normalized === "SELLER") return "Disabled by Seller";
  if (normalized === "ADMIN") return "Disabled by Admin";
  return `Disabled by ${disabledBy.trim()}`;
}

export function AdminProductsManager() {
  // Filter & query state aligned strictly with OpenAPI GET /api/v1/admin/products
  const [statusFilter, setStatusFilter] = useState<ProductStatus | "">("");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    ProductAvailability | ""
  >("");
  const [primaryCategoryId, setPrimaryCategoryId] = useState("");
  const [shopCategoryId, setShopCategoryId] = useState("");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [debouncedMinPrice, setDebouncedMinPrice] = useState("");
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [sortBy, setSortBy] =
    useState<AdminProductSortBy>("product.created_at");
  const [page, setPage] = useState(1);

  // Detail drawer & moderation confirmation state
  const [detailSeed, setDetailSeed] = useState<Product | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [moderationConfirm, setModerationConfirm] = useState<{
    product: Product;
    nextStatus: Extract<AdminModerationProductStatus, "DISABLED" | "REMOVED">;
  } | null>(null);
  const [restoreConfirmProduct, setRestoreConfirmProduct] =
    useState<Product | null>(null);

  // Debounce min/max price inputs
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedMinPrice(minPriceInput.trim());
      setDebouncedMaxPrice(maxPriceInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [minPriceInput, maxPriceInput]);

  const parsedMinPrice =
    debouncedMinPrice !== "" &&
    !Number.isNaN(Number(debouncedMinPrice)) &&
    Number(debouncedMinPrice) >= 0
      ? Number(debouncedMinPrice)
      : undefined;
  const parsedMaxPrice =
    debouncedMaxPrice !== "" &&
    !Number.isNaN(Number(debouncedMaxPrice)) &&
    Number(debouncedMaxPrice) >= 0
      ? Number(debouncedMaxPrice)
      : undefined;

  const isPriceRangeInvalid =
    parsedMinPrice !== undefined &&
    parsedMaxPrice !== undefined &&
    parsedMinPrice > parsedMaxPrice;

  const queryParams: AdminProductQueryParams = useMemo(
    () => ({
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(availabilityFilter ? { availability: availabilityFilter } : {}),
      ...(primaryCategoryId ? { primary_category_id: primaryCategoryId } : {}),
      ...(shopCategoryId ? { shop_category_id: shopCategoryId } : {}),
      ...(!isPriceRangeInvalid && parsedMinPrice !== undefined
        ? { min_price: parsedMinPrice }
        : {}),
      ...(!isPriceRangeInvalid && parsedMaxPrice !== undefined
        ? { max_price: parsedMaxPrice }
        : {}),
      ...(selectedTagIds.length > 0 ? { tagIds: selectedTagIds } : {}),
      sortBy,
      ...(page > 1 ? { page } : {}),
    }),
    [
      statusFilter,
      availabilityFilter,
      primaryCategoryId,
      shopCategoryId,
      isPriceRangeInvalid,
      parsedMinPrice,
      parsedMaxPrice,
      selectedTagIds,
      sortBy,
      page,
    ],
  );

  const {
    data: productsRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAdminProducts(queryParams);

  const { data: platformCatsRes } = useAdminPlatformCategories({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "ASC",
  });
  const { data: sellerColsRes } = useAdminSellerCollections({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "ASC",
  });
  const { data: tagsRes } = useAdminProductTags("ACTIVE");

  const {
    data: detailRes,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminProductDetail(detailSeed?.id, Boolean(detailSeed?.id));

  const mutations = useAdminProductMutations();

  const activeDetail = detailRes?.data || detailSeed;

  // Reset selected gallery index when inspecting a different product
  useEffect(() => {
    setActiveImageIndex(0);
  }, [detailSeed?.id]);

  // Close drawer on Escape unless confirmation dialog is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (detailSeed && !moderationConfirm && !restoreConfirmProduct) {
        setDetailSeed(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailSeed, moderationConfirm, restoreConfirmProduct]);

  const products = productsRes?.data || [];
  const meta = productsRes?.meta;
  const platformCategories = platformCatsRes?.data || [];
  const sellerCollections = sellerColsRes?.data || [];
  const availableTags = tagsRes?.data || [];

  const hasActiveFilters = Boolean(
    statusFilter ||
      availabilityFilter ||
      primaryCategoryId ||
      shopCategoryId ||
      minPriceInput.trim() ||
      maxPriceInput.trim() ||
      selectedTagIds.length > 0 ||
      sortBy !== "product.created_at",
  );

  const resetFilters = () => {
    setStatusFilter("");
    setAvailabilityFilter("");
    setPrimaryCategoryId("");
    setShopCategoryId("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setDebouncedMinPrice("");
    setDebouncedMaxPrice("");
    setSelectedTagIds([]);
    setSortBy("product.created_at");
    setPage(1);
  };

  const toggleTagId = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
    setPage(1);
  };

  const handleSortColumn = (colKey: string) => {
    if (
      colKey === "product.name" ||
      colKey === "product.final_price" ||
      colKey === "product.stock_quantity" ||
      colKey === "product.created_at" ||
      colKey === "product.sold_count" ||
      colKey === "product.rating_avg" ||
      colKey === "product.updated_at"
    ) {
      setSortBy(colKey);
      setPage(1);
    }
  };

  const applyProductStatus = async (
    product: Product,
    nextStatus: AdminModerationProductStatus,
  ) => {
    setPendingActionId(product.id);
    try {
      const res = await mutations.updateProductStatus.mutateAsync({
        productId: product.id,
        status: nextStatus,
      });
      if (res.data && detailSeed?.id === product.id) {
        setDetailSeed(res.data);
      }
      toast.success(
        extractResponseMessage(
          res,
          `Product "${product.name}" status updated to ${nextStatus}.`,
        ),
      );
      if (moderationConfirm?.product.id === product.id) {
        setModerationConfirm(null);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update product status.",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const handleRestoreProduct = async (product: Product) => {
    setPendingActionId(product.id);
    try {
      const res = await mutations.restoreProduct.mutateAsync(product.id);
      if (detailSeed?.id === product.id) {
        if (res.data?.id) {
          setDetailSeed(res.data);
        } else {
          setDetailSeed({
            ...product,
            status: "DRAFT",
            removed_by: null,
            removed_at: null,
          });
        }
      }
      toast.success(
        extractResponseMessage(
          res,
          `"${product.name}" restored to Draft. The seller can review and activate it.`,
        ),
      );
      setRestoreConfirmProduct(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to restore product to Draft.",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const columns: DataTableColumn<Product>[] = [
    {
      key: "product.name",
      header: "Product",
      sortable: true,
      render: (row) => {
        const thumbUrl = row.images?.[0] || null;
        return (
          <div className="flex items-center gap-3 min-w-[240px]">
            <div className="relative w-11 h-11 rounded-xl border border-border-slate bg-surface-container-low overflow-hidden shrink-0">
              <SafeImage
                key={thumbUrl || row.id}
                src={thumbUrl}
                alt={row.name}
                fill
                sizes="44px"
                className="object-cover"
                fallbackIcon={
                  <Package className="w-4 h-4 text-text-muted opacity-50" />
                }
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-on-surface truncate max-w-[260px]">
                {row.name}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-text-muted truncate max-w-[260px]">
                <span>{row.primaryCategoryName || "Uncategorized"}</span>
                {row.brand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{row.brand}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: "shop",
      header: "Shop & Seller",
      render: (row) => (
        <div className="min-w-[150px] space-y-0.5">
          <p className="text-sm font-medium text-on-surface truncate max-w-[180px]">
            {row.shopName || "—"}
          </p>
          {(row.sellerBusinessName || row.sellerName || row.shopCity) && (
            <p className="text-xs text-text-muted truncate max-w-[180px]">
              {[row.sellerBusinessName || row.sellerName, row.shopCity]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "product.final_price",
      header: "Price",
      sortable: true,
      render: (row) => (
        <PriceTag price={row.finalPrice} compareAtPrice={row.price} size="sm" />
      ),
    },
    {
      key: "product.stock_quantity",
      header: "Inventory & Stats",
      sortable: true,
      render: (row) => {
        const isInStock = row.availability
          ? row.availability === "IN_STOCK"
          : row.stock > 0;
        return (
          <div className="space-y-0.5 min-w-[130px]">
            <p className="text-xs font-medium text-on-surface tabular-nums">
              {row.stock} units ·{" "}
              <span
                className={isInStock ? "text-emerald-700" : "text-amber-700"}
              >
                {isInStock ? "In Stock" : "Out of Stock"}
              </span>
            </p>
            <div className="flex items-center gap-2 text-[11px] text-text-muted tabular-nums">
              <span>{row.sold_count ?? 0} sold</span>
              {typeof row.rating === "number" && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Star className="w-3 h-3 text-accent-amber fill-accent-amber" />
                    <span>{row.rating.toFixed(1)}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const removalActorLabel =
          row.status === "REMOVED" ? formatRemovalActor(row.removed_by) : null;
        const disabledActorLabel =
          row.status === "DISABLED"
            ? formatDisabledActor(row.disabled_by)
            : null;

        return (
          <div className="space-y-1 min-w-[140px]">
            <StatusBadge status={row.status} />
            {row.status === "REMOVED" &&
              (removalActorLabel || row.removed_at) && (
                <div className="text-[11px] text-text-muted leading-snug space-y-0.5">
                  {removalActorLabel && (
                    <p className="font-medium text-on-surface-variant">
                      {removalActorLabel}
                    </p>
                  )}
                  {row.removed_at && (
                    <p className="tabular-nums">
                      {formatDateTime(row.removed_at)}
                    </p>
                  )}
                </div>
              )}
            {row.status === "DISABLED" && disabledActorLabel && (
              <p className="text-[11px] font-medium text-text-muted leading-snug">
                {disabledActorLabel}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Moderation",
      align: "right",
      render: (row) => {
        const isBusy =
          (mutations.updateProductStatus.isPending ||
            mutations.restoreProduct.isPending) &&
          pendingActionId === row.id;

        return (
          <div
            className="inline-flex flex-wrap items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailSeed(row)}
              title="View product details"
              aria-label={`View details for ${row.name}`}
            >
              <Eye className="w-4 h-4" />
              <span className="sr-only sm:not-sr-only">View</span>
            </Button>

            {row.status === "REMOVED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => setRestoreConfirmProduct(row)}
                title="Restore removed product back to Draft"
                className="text-primary border-primary/30 hover:bg-primary/5"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Restore to Draft</span>
              </Button>
            ) : (
              <>
                {row.status !== "ACTIVE" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => applyProductStatus(row, "ACTIVE")}
                    title="Activate product"
                    className="text-status-success border-emerald-200 hover:bg-emerald-50"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Activate</span>
                  </Button>
                )}

                {(row.status === "ACTIVE" ||
                  row.status === "DRAFT" ||
                  row.status === "OUT_OF_STOCK") && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() =>
                      setModerationConfirm({
                        product: row,
                        nextStatus: "DISABLED",
                      })
                    }
                    title="Disable product"
                    className="text-amber-700 border-amber-200 hover:bg-amber-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Disable</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="destructive-outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() =>
                    setModerationConfirm({
                      product: row,
                      nextStatus: "REMOVED",
                    })
                  }
                  title="Remove product"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const totalCount = meta?.total ?? products.length;
  const detailImages = activeDetail?.images || [];
  const currentGalleryImage =
    detailImages[activeImageIndex] || detailImages[0] || null;
  const isDetailActionPending =
    Boolean(activeDetail) &&
    (mutations.updateProductStatus.isPending ||
      mutations.restoreProduct.isPending) &&
    pendingActionId === activeDetail?.id;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Marketplace Product Moderation
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Inspect listings across all merchant shops, filter catalog
            inventory, and enforce product status compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-text-muted tabular-nums px-2">
            {totalCount} {totalCount === 1 ? "product" : "products"}
          </span>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetFilters}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => refetch()}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filters & Sorting Panel */}
      <div className="rounded-2xl border border-border-slate bg-surface-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            <span>Filter &amp; Sort Catalog</span>
          </div>
          {availableTags.length > 0 && (
            <button
              type="button"
              onClick={() => setTagsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              <Tags className="w-3.5 h-3.5" />
              <span>
                Filter by Tags
                {selectedTagIds.length > 0 ? ` (${selectedTagIds.length})` : ""}
              </span>
              {tagsExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {/* Status */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-status"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Status
            </label>
            <select
              id="admin-prod-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ProductStatus | "");
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:border-primary-container"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || "ALL"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Availability */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-avail"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Availability
            </label>
            <select
              id="admin-prod-avail"
              value={availabilityFilter}
              onChange={(e) => {
                setAvailabilityFilter(
                  e.target.value as ProductAvailability | "",
                );
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:border-primary-container"
            >
              {AVAILABILITY_OPTIONS.map((opt) => (
                <option key={opt.value || "ALL"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Primary Platform Category */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-cat"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Platform Category
            </label>
            <select
              id="admin-prod-cat"
              value={primaryCategoryId}
              onChange={(e) => {
                setPrimaryCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:border-primary-container"
            >
              <option value="">All Categories</option>
              {platformCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Shop Collection */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-shop-cat"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Shop Collection
            </label>
            <select
              id="admin-prod-shop-cat"
              value={shopCategoryId}
              onChange={(e) => {
                setShopCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:border-primary-container"
            >
              <option value="">All Collections</option>
              {sellerCollections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.shop?.name ? `${col.name} (${col.shop.name})` : col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Min Price */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-min-price"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Min Price (PKR)
            </label>
            <Input
              id="admin-prod-min-price"
              type="number"
              min={0}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setDebouncedMinPrice(minPriceInput.trim());
                  setPage(1);
                }
              }}
              placeholder="0"
              className="h-10 text-xs tabular-nums"
            />
          </div>

          {/* Max Price */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-max-price"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Max Price (PKR)
            </label>
            <Input
              id="admin-prod-max-price"
              type="number"
              min={0}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setDebouncedMaxPrice(maxPriceInput.trim());
                  setPage(1);
                }
              }}
              placeholder="Any"
              className="h-10 text-xs tabular-nums"
            />
          </div>

          {/* Sort By */}
          <div className="space-y-1">
            <label
              htmlFor="admin-prod-sort"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Sort By
            </label>
            <select
              id="admin-prod-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as AdminProductSortBy);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:border-primary-container"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isPriceRangeInvalid && (
          <p className="text-xs text-status-danger">
            Minimum price cannot exceed maximum price. Price bounds will apply
            once corrected.
          </p>
        )}

        {/* Expandable Multi-Tag Selector */}
        {tagsExpanded && availableTags.length > 0 && (
          <div className="pt-3 border-t border-border-slate space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-text-muted">
                Select one or more product tags (matches products carrying any
                selected tag)
              </span>
              {selectedTagIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTagIds([]);
                    setPage(1);
                  }}
                  className="text-xs font-semibold text-status-danger hover:underline cursor-pointer"
                >
                  Clear tags ({selectedTagIds.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {availableTags.map((tag) => {
                const selected = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTagId(tag.id)}
                    aria-pressed={selected}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? "bg-primary-container text-on-primary border-primary-container"
                        : "bg-surface-page text-on-surface border-border-slate hover:border-primary/50"
                    }`}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Data Table */}
      <DataTable
        data={products}
        columns={columns}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        isFetching={isFetching}
        error={
          error instanceof Error
            ? error.message
            : error
              ? "Failed to load marketplace products."
              : null
        }
        onRetry={() => refetch()}
        onRowClick={(row) => setDetailSeed(row)}
        page={meta?.page || page}
        totalPages={meta?.totalPages || 1}
        totalItems={meta?.total}
        hasPreviousPage={meta?.hasPreviousPage}
        hasNextPage={meta?.hasNextPage}
        onPageChange={setPage}
        sortBy={sortBy}
        sortOrder="DESC"
        onSort={handleSortColumn}
        emptyTitle={
          hasActiveFilters
            ? "No products match the selected filters"
            : "No marketplace products found"
        }
        emptyDescription={
          hasActiveFilters
            ? "Adjust or reset your category, price, status, or tag filters to inspect more listings."
            : "Products listed by approved merchant shops will appear here."
        }
      />

      {/* Product Detail Slide-Over Drawer (GET /api/v1/admin/products/{id}) */}
      {detailSeed && activeDetail && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Product details drawer"
          onClick={() => setDetailSeed(null)}
        >
          <div
            className="w-full max-w-xl bg-surface-card h-full overflow-y-auto shadow-[var(--shadow-level-3)] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-6">
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border-slate pb-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display font-bold text-xl text-on-surface">
                      {activeDetail.name}
                    </h2>
                    {(isDetailLoading || isDetailFetching) && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                    <StatusBadge status={activeDetail.status} />
                    {activeDetail.brand && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeDetail.brand}</span>
                      </>
                    )}
                    {activeDetail.primaryCategoryName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeDetail.primaryCategoryName}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-text-subtle break-all pt-0.5">
                    ID: {activeDetail.id}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailSeed(null)}
                  aria-label="Close product details"
                  className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-page cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailError && (
                <ErrorState
                  title="Could not refresh full product details"
                  message={
                    detailError instanceof Error
                      ? detailError.message
                      : "Failed to retrieve product details."
                  }
                  onRetry={() => refetchDetail()}
                />
              )}

              {/* Removal / Disable Moderation Audit Notice */}
              {activeDetail.status === "REMOVED" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-rose-800">
                      {formatRemovalActor(activeDetail.removed_by) ||
                        "Removed Product"}
                    </span>
                    {activeDetail.removed_at && (
                      <span className="text-rose-700/90 tabular-nums">
                        {formatDateTime(activeDetail.removed_at)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-rose-900/80 leading-relaxed">
                    Direct status updates are unavailable while a product is
                    removed. Restoring moves this product back to{" "}
                    <span className="font-semibold">DRAFT</span> (not ACTIVE) so
                    the seller can review and activate it through the normal
                    activation flow.
                  </p>
                </div>
              )}

              {activeDetail.status === "DISABLED" &&
                activeDetail.disabled_by && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-amber-900">
                      {formatDisabledActor(activeDetail.disabled_by)}
                    </p>
                    <p className="text-xs text-amber-800/85 leading-relaxed">
                      This listing is currently hidden from customer storefronts
                      until activated.
                    </p>
                  </div>
                )}

              {/* Gallery */}
              <div className="space-y-3">
                <div className="relative w-full aspect-[4/3] rounded-xl border border-border-slate bg-surface-container-low overflow-hidden">
                  <SafeImage
                    key={currentGalleryImage || activeDetail.id}
                    src={currentGalleryImage}
                    alt={activeDetail.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 520px"
                    className="object-contain p-2"
                    fallbackIcon={
                      <Package className="w-10 h-10 text-text-muted opacity-40" />
                    }
                  />
                </div>
                {detailImages.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {detailImages.map((imgUrl, idx) => (
                      <button
                        key={`${imgUrl}_${idx}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative w-14 h-14 rounded-lg border overflow-hidden shrink-0 cursor-pointer ${
                          activeImageIndex === idx
                            ? "border-primary ring-2 ring-primary/25"
                            : "border-border-slate opacity-80 hover:opacity-100"
                        }`}
                      >
                        <SafeImage
                          src={imgUrl}
                          alt={`${activeDetail.name} thumbnail ${idx + 1}`}
                          fill
                          sizes="56px"
                          className="object-cover"
                          fallbackIcon={
                            <Package className="w-4 h-4 text-text-muted opacity-40" />
                          }
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Pricing & Discounts */}
              <div className="space-y-3 border-t border-border-slate pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Pricing &amp; Inventory
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-text-muted block">Final Price</span>
                    <span className="font-bold text-base text-on-surface tabular-nums mt-0.5 block">
                      {formatPKR(activeDetail.finalPrice)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Base Price</span>
                    <span className="font-medium text-on-surface tabular-nums mt-0.5 block">
                      {formatPKR(activeDetail.price)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Discount</span>
                    <span className="font-medium text-on-surface tabular-nums mt-0.5 block">
                      {activeDetail.discount_type &&
                      activeDetail.discount_type !== "NONE" &&
                      Number(
                        activeDetail.discount_value ?? activeDetail.discount,
                      ) > 0
                        ? activeDetail.discount_type === "PERCENTAGE"
                          ? `${activeDetail.discount_value ?? activeDetail.discount}%`
                          : `${formatPKR(activeDetail.discount_value)} off`
                        : "None"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">
                      Stock Quantity
                    </span>
                    <span className="font-semibold text-on-surface tabular-nums mt-0.5 block">
                      {activeDetail.stock} units
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Availability</span>
                    <span className="font-medium text-on-surface mt-0.5 block">
                      {(
                        activeDetail.availability
                          ? activeDetail.availability === "IN_STOCK"
                          : activeDetail.stock > 0
                      )
                        ? "In Stock"
                        : "Out of Stock"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">
                      Units Sold / Rating
                    </span>
                    <span className="font-medium text-on-surface tabular-nums mt-0.5 block">
                      {(activeDetail.sold_count ?? 0) > 0
                        ? `${activeDetail.sold_count} sold`
                        : ""}
                      {typeof activeDetail.rating === "number"
                        ? ` · ${activeDetail.rating.toFixed(1)} (${activeDetail.reviewsCount ?? 0})`
                        : ""}
                    </span>
                  </div>
                </div>
                {Boolean(
                  activeDetail.sale_starts_at ||
                    activeDetail.sale_ends_at ||
                    activeDetail.is_prepaid_only ||
                    activeDetail.weightKg,
                ) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted pt-1">
                    {activeDetail.weightKg !== undefined && (
                      <span className="tabular-nums">
                        Weight: {activeDetail.weightKg} kg
                      </span>
                    )}
                    {activeDetail.is_prepaid_only && (
                      <span>Prepaid payment required</span>
                    )}
                    {activeDetail.sale_starts_at && (
                      <span className="tabular-nums">
                        Sale starts: {formatDate(activeDetail.sale_starts_at)}
                      </span>
                    )}
                    {activeDetail.sale_ends_at && (
                      <span className="tabular-nums">
                        Sale ends: {formatDate(activeDetail.sale_ends_at)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Categories & Tags */}
              <div className="space-y-3 border-t border-border-slate pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-primary" />
                  <span>Categories &amp; Product Tags</span>
                </h3>
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-text-muted">Platform Category: </span>
                    <span className="font-semibold text-on-surface">
                      {activeDetail.primaryCategoryName ||
                        activeDetail.primary_category_id ||
                        "—"}
                    </span>
                  </div>
                  {activeDetail.shop_categories &&
                    activeDetail.shop_categories.length > 0 && (
                      <div>
                        <span className="text-text-muted">
                          Shop Collections:{" "}
                        </span>
                        <span className="font-medium text-on-surface">
                          {activeDetail.shop_categories
                            .map((c) => c.name)
                            .join(" · ")}
                        </span>
                      </div>
                    )}
                  <div>
                    <span className="text-text-muted">Tags: </span>
                    {activeDetail.tags && activeDetail.tags.length > 0 ? (
                      <span className="font-medium text-on-surface">
                        {activeDetail.tags.join(" · ")}
                      </span>
                    ) : (
                      <span className="text-text-subtle">No tags assigned</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Shop & Seller Details */}
              <div className="space-y-3 border-t border-border-slate pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-primary" />
                  <span>Merchant &amp; Shop Context</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-text-muted block">Shop</span>
                    <span className="font-semibold text-on-surface mt-0.5 block">
                      {activeDetail.shopName || "—"}
                      {activeDetail.shopCity
                        ? ` · ${activeDetail.shopCity}`
                        : ""}
                    </span>
                    {activeDetail.shopStatus && (
                      <span className="text-[11px] text-text-muted">
                        Shop Status: {activeDetail.shopStatus}
                      </span>
                    )}
                  </div>
                  {/* Seller Details */}
                  <div>
                    <span className="text-text-muted block">Seller Name</span>

                    <span className="font-medium text-on-surface mt-0.5 inline-flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-text-subtle shrink-0" />

                      <span>
                        {activeDetail.seller?.name ||
                          activeDetail.sellerName ||
                          "—"}
                      </span>
                    </span>
                  </div>

                  <div>
                    <span className="text-text-muted block">
                      Seller Business
                    </span>

                    <span className="font-medium text-on-surface mt-0.5 block">
                      {activeDetail.seller?.business_name ||
                        activeDetail.sellerBusinessName ||
                        "—"}
                    </span>
                  </div>

                  <div>
                    <span className="text-text-muted block">Seller Email</span>

                    <span className="font-medium text-on-surface mt-0.5 block break-all">
                      {activeDetail.seller?.email ||
                        activeDetail.seller?.business_email ||
                        activeDetail.sellerEmail ||
                        "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Created At</span>
                    <span className="font-medium text-on-surface tabular-nums mt-0.5 inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-text-subtle shrink-0" />
                      <span>{formatDateTime(activeDetail.createdAt)}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Last Updated</span>
                    <span className="font-medium text-on-surface tabular-nums mt-0.5 block">
                      {formatDateTime(activeDetail.updatedAt)}
                    </span>
                  </div>
                  {activeDetail.status === "REMOVED" && (
                    <>
                      <div>
                        <span className="text-text-muted block">Removed By</span>
                        <span className="font-medium text-on-surface mt-0.5 block">
                          {activeDetail.removed_by === "SELLER"
                            ? "Seller"
                            : activeDetail.removed_by === "ADMIN"
                              ? "Admin"
                              : "—"}
                        </span>
                      </div>
                      {activeDetail.removed_at && (
                        <div>
                          <span className="text-text-muted block">
                            Removed At
                          </span>
                          <span className="font-medium text-on-surface tabular-nums mt-0.5 block">
                            {formatDateTime(activeDetail.removed_at)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                  {activeDetail.status === "DISABLED" &&
                    activeDetail.disabled_by && (
                      <div>
                        <span className="text-text-muted block">
                          Disabled By
                        </span>
                        <span className="font-medium text-on-surface mt-0.5 block">
                          {activeDetail.disabled_by.toUpperCase() === "SELLER"
                            ? "Seller"
                            : activeDetail.disabled_by.toUpperCase() === "ADMIN"
                              ? "Admin"
                              : activeDetail.disabled_by}
                        </span>
                      </div>
                    )}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2 border-t border-border-slate pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Description
                </h3>
                <p className="text-sm text-on-surface-variant whitespace-pre-line leading-relaxed">
                  {activeDetail.description ||
                    "No product description provided."}
                </p>
              </div>
            </div>

            {/* Sticky Drawer Footer Moderation Actions */}
            <div className="p-4 border-t border-border-slate bg-surface-page flex flex-wrap items-center justify-end gap-2">
              {activeDetail.status === "REMOVED" ? (
                <Button
                  type="button"
                  variant="pill"
                  size="sm"
                  disabled={isDetailActionPending}
                  onClick={() => setRestoreConfirmProduct(activeDetail)}
                >
                  {isDetailActionPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" />
                  )}
                  <span>Restore to Draft</span>
                </Button>
              ) : (
                <>
                  {activeDetail.status !== "ACTIVE" && (
                    <Button
                      type="button"
                      variant="pill"
                      size="sm"
                      disabled={isDetailActionPending}
                      onClick={() =>
                        applyProductStatus(activeDetail, "ACTIVE")
                      }
                    >
                      {isDetailActionPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>Activate Product</span>
                    </Button>
                  )}

                  {(activeDetail.status === "ACTIVE" ||
                    activeDetail.status === "DRAFT" ||
                    activeDetail.status === "OUT_OF_STOCK") && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isDetailActionPending}
                      onClick={() =>
                        setModerationConfirm({
                          product: activeDetail,
                          nextStatus: "DISABLED",
                        })
                      }
                      className="text-amber-700 border-amber-200 hover:bg-amber-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Disable</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isDetailActionPending}
                    onClick={() =>
                      setModerationConfirm({
                        product: activeDetail,
                        nextStatus: "REMOVED",
                      })
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Product</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Destructive Moderation Actions (DISABLED / REMOVED) */}
      <ConfirmDialog
        open={Boolean(moderationConfirm)}
        onOpenChange={(open) => {
          if (!open) setModerationConfirm(null);
        }}
        title={
          moderationConfirm?.nextStatus === "REMOVED"
            ? "Remove Product From Marketplace?"
            : "Disable Product Listing?"
        }
        description={
          moderationConfirm?.nextStatus === "REMOVED"
            ? `Removing "${moderationConfirm?.product.name || ""}" marks it REMOVED and hides it from all customer storefronts while keeping historical order records intact.`
            : `Disabling "${moderationConfirm?.product.name || ""}" immediately hides it from customer search and storefront catalogs until re-activated.`
        }
        confirmLabel={
          moderationConfirm?.nextStatus === "REMOVED"
            ? "Remove Product"
            : "Disable Product"
        }
        variant="destructive"
        isLoading={mutations.updateProductStatus.isPending}
        onConfirm={() => {
          if (!moderationConfirm) return;
          applyProductStatus(
            moderationConfirm.product,
            moderationConfirm.nextStatus,
          );
        }}
      />

      {/* Confirmation Dialog for Restoring Removed Product to Draft */}
      <ConfirmDialog
        open={Boolean(restoreConfirmProduct)}
        onOpenChange={(open) => {
          if (!open) setRestoreConfirmProduct(null);
        }}
        title="Restore Removed Product to Draft?"
        description={`Restoring "${restoreConfirmProduct?.name || ""}" moves it back to DRAFT (not ACTIVE), so the seller can review and activate it through the normal activation flow.`}
        confirmLabel="Restore to Draft"
        variant="default"
        isLoading={mutations.restoreProduct.isPending}
        onConfirm={() => {
          if (!restoreConfirmProduct) return;
          handleRestoreProduct(restoreConfirmProduct);
        }}
      />
    </div>
  );
}