'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Star,
  Store,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { StorefrontShell } from '@/components/storefront/StorefrontShell';
import { ShopCard, ShopCardSkeleton } from '@/components/storefront/ShopCard';
import { FeatureUnavailable } from '@/components/ui/FeatureUnavailable';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useActiveShopCategories,
  usePublicShops,
} from '@/hooks/queries/useMarketplaceQueries';
import { ApiError, isApiNotAvailableError } from '@/lib/api/errors';
import { PublicShopSortBy } from '@/types';

const PAGE_LIMIT = 12;

export default function ShopsDirectoryPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [shopCategoryId, setShopCategoryId] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<PublicShopSortBy>('shop.is_featured');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: categoriesRes } = useActiveShopCategories();
  const shopCategories = categoriesRes?.data || [];

  const { data, isLoading, isFetching, error, refetch } = usePublicShops({
    page,
    limit: PAGE_LIMIT,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(shopCategoryId ? { shopCategoryId } : {}),
    ...(featuredOnly ? { featured: true } : {}),
    sortBy,
    sortOrder,
  });

  const shops = data?.data || [];
  const meta = data?.meta;
  const totalItems = meta?.total ?? shops.length;
  const totalPages = Math.max(1, meta?.totalPages ?? Math.ceil(totalItems / PAGE_LIMIT));
  const currentPage = meta?.page ?? page;
  const hasPreviousPage = meta?.hasPreviousPage ?? currentPage > 1;
  const hasNextPage = meta?.hasNextPage ?? currentPage < totalPages;

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(shopCategoryId) ||
    featuredOnly ||
    sortBy !== 'shop.is_featured' ||
    sortOrder !== 'DESC';

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setShopCategoryId('');
    setFeaturedOnly(false);
    setSortBy('shop.is_featured');
    setSortOrder('DESC');
    setPage(1);
  };

  const isValidationError = error instanceof ApiError && error.statusCode === 400;

  return (
    <StorefrontShell>
      <div className="marto-container py-8 sm:py-10 space-y-6">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
              Verified Merchant Directory
            </h1>
            <p className="text-sm text-text-muted">
              Browse independent Pakistani storefronts vetted and approved by Marto.
            </p>
          </div>

          {!isLoading && !error && (
            <p className="text-xs font-medium text-text-muted tabular-nums">
              {totalItems} {totalItems === 1 ? 'storefront' : 'storefronts'}
              {isFetching ? ' · Updating...' : ''}
            </p>
          )}
        </div>

        {/* Filters & Sorting Bar */}
        <div className="rounded-2xl border border-border-slate bg-surface-card p-4 shadow-[var(--shadow-level-1)] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by shop name, city, or category..."
                aria-label="Search verified shops"
                className="pl-10"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={shopCategoryId}
                onChange={(e) => {
                  setShopCategoryId(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by shop category"
                className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
              >
                <option value="">All Shop Categories</option>
                {shopCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as PublicShopSortBy);
                  setPage(1);
                }}
                aria-label="Sort shops by"
                className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
              >
                <option value="shop.is_featured">Featured First</option>
                <option value="shop.created_at">Newest</option>
                <option value="shop.name">Shop Name</option>
                <option value="shop.city">City</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value as 'ASC' | 'DESC');
                  setPage(1);
                }}
                aria-label="Sort direction"
                className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
              >
                <option value="DESC">Descending</option>
                <option value="ASC">Ascending</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFeaturedOnly((v) => !v);
                  setPage(1);
                }}
                aria-pressed={featuredOnly}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  featuredOnly
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-surface-page border-border-slate text-on-surface-variant hover:border-primary'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    featuredOnly ? 'fill-amber-500 text-amber-500' : 'text-text-subtle'
                  }`}
                />
                <span>Featured Only</span>
              </button>

              <span className="inline-flex items-center gap-1 text-[11px] text-text-subtle">
                <ArrowUpDown className="w-3 h-3" />
                <span>
                  Sorted by{' '}
                  {sortBy === 'shop.is_featured'
                    ? 'Featured'
                    : sortBy === 'shop.created_at'
                    ? 'Created'
                    : sortBy === 'shop.name'
                    ? 'Name'
                    : 'City'}{' '}
                  ({sortOrder})
                </span>
              </span>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-xs text-text-muted hover:text-on-surface"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </Button>
            )}
          </div>
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <ShopCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          isApiNotAvailableError(error) ? (
            <FeatureUnavailable
              title="Public Shop Directory Service Pending"
              description={error.message}
              endpointHint={`${error.method} ${error.path}`}
              backHref="/products"
              backLabel="Browse Catalog Instead"
            />
          ) : (
            <ErrorState
              title={isValidationError ? 'Invalid filter parameters' : 'Unable to load verified shops'}
              message={
                error instanceof Error ? error.message : 'Unable to load verified shops.'
              }
              onRetry={() => {
                if (isValidationError) {
                  handleResetFilters();
                } else {
                  refetch();
                }
              }}
            />
          )
        ) : shops.length === 0 ? (
          <EmptyState
            icon={<Store className="w-6 h-6" />}
            title={
              hasActiveFilters
                ? 'No storefronts match your filters'
                : 'No verified storefronts available yet'
            }
            description={
              hasActiveFilters
                ? 'Try adjusting your search term, category filter, or featured toggle.'
                : 'Approved Marto merchants will appear here as soon as their shops are active.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={handleResetFilters}>
                  Reset Filters
                </Button>
              ) : (
                <Link href="/sell/register">
                  <Button variant="pill" size="sm">
                    Apply as Seller
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {shops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </div>

            {/* Pagination */}
            {(hasPreviousPage || hasNextPage || totalPages > 1) && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border-slate">
                <p className="text-xs text-text-muted tabular-nums">
                  Page <span className="font-semibold text-on-surface">{currentPage}</span> of{' '}
                  <span className="font-semibold text-on-surface">{totalPages}</span>
                  {typeof meta?.total === 'number' && ` · ${meta.total} total`}
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasPreviousPage || isFetching}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="rounded-full"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasNextPage || isFetching}
                    onClick={() => {
                      setPage((p) => p + 1);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="rounded-full"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </StorefrontShell>
  );
}
