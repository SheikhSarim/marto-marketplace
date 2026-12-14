"use client";

import React, { Suspense, useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  Tags,
  Check,
  RefreshCw,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductCard } from "@/components/storefront/ProductCard";
import { Button } from "@/components/ui/button";
import { ProductGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import {
  usePublicCategories,
  usePublicCategoryTags,
  usePublicProducts,
} from "@/hooks/queries/useMarketplaceQueries";
import { ProductAvailability } from "@/types";
import { ProductFilterParams } from "@/services/product.service";

const VALID_SORT_FIELDS: Array<NonNullable<ProductFilterParams["sortBy"]>> = [
  "product.created_at",
  "product.final_price",
  "product.name",
  "product.sold_count",
  "product.rating_avg",
];

function parseInitialTagIds(searchParams: URLSearchParams): string[] {
  const rawAll = searchParams.getAll("tagIds");
  const split = rawAll.flatMap((v) =>
    v
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  return Array.from(new Set(split));
}

function ProductsCatalogContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialSearch =
    searchParams.get("search") || searchParams.get("q") || "";
  const initialCategoryId =
    searchParams.get("primary_category_id") ||
    searchParams.get("categoryId") ||
    "";
  const initialAvailabilityParam = searchParams.get("availability");
  const initialAvailability: ProductAvailability | "" =
    initialAvailabilityParam === "IN_STOCK" ||
    initialAvailabilityParam === "OUT_OF_STOCK"
      ? initialAvailabilityParam
      : "";
  const initialMinPrice = searchParams.get("min_price") || "";
  const initialMaxPrice = searchParams.get("max_price") || "";
  const initialSortParam = searchParams.get("sortBy") as NonNullable<
    ProductFilterParams["sortBy"]
  > | null;
  const initialSort: NonNullable<ProductFilterParams["sortBy"]> =
    initialSortParam && VALID_SORT_FIELDS.includes(initialSortParam)
      ? initialSortParam
      : "product.created_at";
  const initialPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const initialTagIds = parseInitialTagIds(searchParams);

  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(initialTagIds);
  const [availability, setAvailability] = useState<ProductAvailability | "">(
    initialAvailability,
  );
  const [minPrice, setMinPrice] = useState(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice);
  const [sortBy, setSortBy] =
    useState<NonNullable<ProductFilterParams["sortBy"]>>(initialSort);
  const [page, setPage] = useState(initialPage);

  // Debounce keyword search so typing smoothly queries GET /api/v1/products
  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch.trim()) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  // Sync active filters to URL query parameters without unnecessary history entries
  const desiredQueryString = useMemo(() => {
    const qp = new URLSearchParams();
    if (debouncedSearch.trim()) qp.set("search", debouncedSearch.trim());
    if (categoryId) qp.set("primary_category_id", categoryId);
    for (const tagId of selectedTagIds) {
      qp.append("tagIds", tagId);
    }
    if (availability) qp.set("availability", availability);
    if (minPrice !== "" && !Number.isNaN(Number(minPrice)))
      qp.set("min_price", minPrice);
    if (maxPrice !== "" && !Number.isNaN(Number(maxPrice)))
      qp.set("max_price", maxPrice);
    if (sortBy !== "product.created_at") qp.set("sortBy", sortBy);
    if (page > 1) qp.set("page", String(page));
    return qp.toString();
  }, [
    debouncedSearch,
    categoryId,
    selectedTagIds,
    availability,
    minPrice,
    maxPrice,
    sortBy,
    page,
  ]);

  const currentSearchParamStr = searchParams.toString();
  useEffect(() => {
    if (desiredQueryString !== currentSearchParamStr) {
      router.replace(
        desiredQueryString ? `/products?${desiredQueryString}` : "/products",
        {
          scroll: false,
        },
      );
    }
  }, [desiredQueryString, currentSearchParamStr, router]);

  const { data: categoriesRes } = usePublicCategories();
  const categories = (categoriesRes?.data || []).filter(
    (c) => c.status === "ACTIVE",
  );

  const {
    tags: categoryTags,
    isLoading: tagsLoading,
    error: tagsError,
    refetch: refetchTags,
  } = usePublicCategoryTags(categoryId || undefined);

  const filters: ProductFilterParams = {
    status: "ACTIVE",
    page,
    limit: 16,
    sortBy,
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(categoryId ? { primary_category_id: categoryId } : {}),
    ...(selectedTagIds.length > 0 ? { tagIds: selectedTagIds } : {}),
    ...(availability ? { availability } : {}),
    ...(minPrice !== "" && !Number.isNaN(Number(minPrice))
      ? { minPrice: Number(minPrice) }
      : {}),
    ...(maxPrice !== "" && !Number.isNaN(Number(maxPrice))
      ? { maxPrice: Number(maxPrice) }
      : {}),
  };

  const {
    data: productsRes,
    isLoading,
    error,
    refetch,
  } = usePublicProducts(filters);
  const products = productsRes?.data || [];
  const meta = productsRes?.meta;
  const totalPages = meta?.totalPages || 1;

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDebouncedSearch(search);
    setPage(1);
  };

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    setSelectedTagIds([]);
    setPage(1);
  };

  const handleToggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
    setPage(1);
  };

  const handleClearTags = () => {
    setSelectedTagIds([]);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryId("");
    setSelectedTagIds([]);
    setAvailability("");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("product.created_at");
    setPage(1);
  };

  const hasFilters = Boolean(
    debouncedSearch.trim() ||
    search.trim() ||
    categoryId ||
    selectedTagIds.length > 0 ||
    availability ||
    minPrice ||
    maxPrice,
  );

  return (
    <div className="marto-container py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
            Marketplace Catalog
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Discover verified products across active Marto merchant storefronts.
          </p>
        </div>
        {typeof meta?.total === "number" && (
          <span className="text-xs font-semibold text-text-muted tabular-nums">
            {meta.total} {meta.total === 1 ? "listing" : "listings"} found
          </span>
        )}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-border-slate bg-surface-card p-4 shadow-[var(--shadow-level-1)] space-y-3.5">
        <form
          onSubmit={handleSearchFormSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
        >
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, brand, category, or tags..."
              aria-label="Search marketplace products"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-border-slate bg-surface-page text-sm text-on-surface focus:outline-none focus:border-primary-container"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => handleCategoryChange(e.target.value)}
            aria-label="Filter by category"
            className="h-10 px-3 rounded-lg border border-border-slate bg-surface-page text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={availability}
            onChange={(e) => {
              setAvailability(e.target.value as ProductAvailability | "");
              setPage(1);
            }}
            aria-label="Filter by stock availability"
            className="h-10 px-3 rounded-lg border border-border-slate bg-surface-page text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="">Any Stock</option>
            <option value="IN_STOCK">In Stock Only</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Min PKR"
              aria-label="Minimum price in PKR"
              className="h-10 px-3 rounded-lg border border-border-slate bg-surface-page text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary-container"
            />
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Max PKR"
              aria-label="Maximum price in PKR"
              className="h-10 px-3 rounded-lg border border-border-slate bg-surface-page text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary-container"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(
                e.target.value as NonNullable<ProductFilterParams["sortBy"]>,
              );
              setPage(1);
            }}
            aria-label="Sort products"
            className="h-10 px-3 rounded-lg border border-border-slate bg-surface-page text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="product.created_at">Newest First</option>
            <option value="product.final_price">Price</option>
            <option value="product.name">Name (A–Z)</option>
            <option value="product.sold_count">Popularity</option>
            <option value="product.rating_avg">Rating</option>
          </select>
        </form>

        {/* Category Tags Filter Section */}
        <div className="pt-3 border-t border-border-slate/70 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface">
              <Tags className="w-3.5 h-3.5 text-primary" />
              <span>Tags</span>
              {selectedTagIds.length > 0 && (
                <span className="text-text-muted font-medium tabular-nums">
                  ({selectedTagIds.length} selected)
                </span>
              )}
            </div>
            {selectedTagIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearTags}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Tags</span>
              </button>
            )}
          </div>

          {!categoryId ? (
            <p className="text-xs text-text-muted">
              Select a category above to filter by category product tags.
            </p>
          ) : tagsLoading ? (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-7 w-20 rounded-full bg-surface-container-low border border-border-slate animate-pulse"
                />
              ))}
            </div>
          ) : tagsError ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-status-danger">
              <span>
                {tagsError instanceof Error
                  ? tagsError.message
                  : "Unable to load tags for this category."}
              </span>
              <button
                type="button"
                onClick={refetchTags}
                className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          ) : categoryTags.length === 0 ? (
            <p className="text-xs text-text-muted">
              No active product tags assigned to this category yet.
            </p>
          ) : (
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Filter by product tags"
            >
              {categoryTags.map((tag) => {
                const isSelected = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleToggleTag(tag.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-primary-container text-on-primary border-primary-container"
                        : "bg-surface-page text-on-surface border-border-slate hover:border-primary"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 shrink-0" />}
                    <span>{tag.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between pt-2.5 border-t border-border-slate/70">
            <div className="flex items-center gap-1.5 text-xs text-text-muted">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Active filters applied</span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear all filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <ProductGridSkeleton count={8} />
      ) : error ? (
        <ErrorState
          message={
            error instanceof Error ? error.message : "Unable to load catalog."
          }
          onRetry={() => refetch()}
        />
      ) : products.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="Try adjusting your search keywords, tags, or category filters to explore other listings."
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </Button>
              <span className="text-xs font-semibold text-text-muted tabular-nums">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ProductsCatalogPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="marto-container py-10">
            <ProductGridSkeleton count={8} />
          </div>
        }
      >
        <ProductsCatalogContent />
      </Suspense>
    </StorefrontShell>
  );
}
