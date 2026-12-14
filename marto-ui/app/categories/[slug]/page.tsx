'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Tag, Tags, Check, X, RefreshCw } from 'lucide-react';
import { StorefrontShell } from '@/components/storefront/StorefrontShell';
import { ProductCard } from '@/components/storefront/ProductCard';
import { SafeImage } from '@/components/ui/SafeImage';
import { ProductGridSkeleton } from '@/components/ui/Skeletons';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/button';
import {
  usePublicCategories,
  usePublicCategoryDetail,
  usePublicCategoryTags,
  usePublicProducts,
} from '@/hooks/queries/useMarketplaceQueries';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function CategoryBrowsePage() {
  const params = useParams<{ slug: string }>();
  const slugOrId = params?.slug ? decodeURIComponent(params.slug) : '';
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const {
    data: categoriesRes,
    isLoading: catsLoading,
    error: catsError,
    refetch: refetchCategories,
  } = usePublicCategories();
  const category = useMemo(() => {
    const list = categoriesRes?.data || [];
    return list.find((c) => c.id === slugOrId || c.slug === slugOrId);
  }, [categoriesRes?.data, slugOrId]);

  const targetCategoryId = category?.id || (UUID_REGEX.test(slugOrId) ? slugOrId : '');

  const { data: categoryDetailRes, isLoading: categoryDetailLoading } = usePublicCategoryDetail(
    targetCategoryId || undefined,
    Boolean(targetCategoryId)
  );

  const resolvedCategory = category || categoryDetailRes?.data;
  const categoryName = resolvedCategory?.name || '';
  const categoryDescription = resolvedCategory?.description?.trim() || '';
  const categoryImageUrl =
    (
      categoryDetailRes?.data?.image_url ||
      categoryDetailRes?.data?.image ||
      category?.image_url ||
      category?.image ||
      ''
    ).trim() || null;
  const isHeaderLoading =
    (catsLoading && !resolvedCategory) ||
    (Boolean(targetCategoryId) && !resolvedCategory && categoryDetailLoading);

  useEffect(() => {
    setSelectedTagIds([]);
  }, [targetCategoryId]);

  const {
    tags: categoryTags,
    isLoading: tagsLoading,
    error: tagsError,
    refetch: refetchTags,
  } = usePublicCategoryTags(targetCategoryId || undefined);

  const {
    data: productsRes,
    isLoading: productsLoading,
    error,
    refetch,
  } = usePublicProducts(
    {
      status: 'ACTIVE',
      primary_category_id: targetCategoryId,
      ...(selectedTagIds.length > 0 ? { tagIds: selectedTagIds } : {}),
    },
    Boolean(targetCategoryId)
  );

  const products = productsRes?.data || [];

  const handleToggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  return (
    <StorefrontShell>
      <div className="marto-container py-8 sm:py-10 space-y-6">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Products</span>
        </Link>

        <div className="rounded-2xl border border-border-slate bg-surface-card p-6 sm:p-8 shadow-[var(--shadow-level-1)] flex items-center gap-4 sm:gap-5">
          {isHeaderLoading ? (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-surface-container-low border border-border-slate animate-pulse shrink-0" />
          ) : (
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-border-slate bg-surface-container-low shrink-0">
              <SafeImage
                key={categoryImageUrl || targetCategoryId || slugOrId}
                src={categoryImageUrl}
                alt={categoryName || 'Category'}
                fill
                sizes="80px"
                className="object-cover"
                containerClassName="bg-primary/10 text-primary"
                fallbackIcon={<Tag className="w-6 h-6 text-primary" />}
              />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
              {isHeaderLoading ? 'Loading Category...' : categoryName || 'Category Catalog'}
            </h1>
            {categoryDescription && (
              <p className="text-sm text-text-muted mt-1.5 max-w-2xl">
                {categoryDescription}
              </p>
            )}
          </div>
        </div>

        {/* Category Tags Filter Section */}
        {targetCategoryId && (
          <div className="rounded-2xl border border-border-slate bg-surface-card p-4 shadow-[var(--shadow-level-1)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface">
                <Tags className="w-3.5 h-3.5 text-primary" />
                <span>Filter by Tags</span>
                {selectedTagIds.length > 0 && (
                  <span className="text-text-muted font-medium tabular-nums">
                    ({selectedTagIds.length} selected)
                  </span>
                )}
              </div>
              {selectedTagIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTagIds([])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Tags</span>
                </button>
              )}
            </div>

            {tagsLoading ? (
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
                    : 'Unable to load tags for this category.'}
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
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by product tags">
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
                          ? 'bg-primary-container text-on-primary border-primary-container'
                          : 'bg-surface-page text-on-surface border-border-slate hover:border-primary'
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
        )}

        {catsLoading && !targetCategoryId ? (
          <ProductGridSkeleton count={8} />
        ) : catsError && !targetCategoryId ? (
          <ErrorState
            message={
              catsError instanceof Error
                ? catsError.message
                : 'Unable to load category details.'
            }
            onRetry={() => refetchCategories()}
          />
        ) : !targetCategoryId ? (
          <EmptyState
            title="Category not found"
            description="This marketplace category may have been disabled or removed."
            action={
              <Link href="/products">
                <Button variant="outline" size="sm">
                  Browse All Products
                </Button>
              </Link>
            }
          />
        ) : productsLoading ? (
          <ProductGridSkeleton count={8} />
        ) : error ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Unable to load category listings.'}
            onRetry={() => refetch()}
          />
        ) : products.length === 0 ? (
          <EmptyState
            title={selectedTagIds.length > 0 ? 'No products match these tags' : 'No listings in this category yet'}
            description={
              selectedTagIds.length > 0
                ? 'Try clearing or selecting different product tags to explore more items in this category.'
                : "Merchants haven't assigned active products to this category yet."
            }
            action={
              selectedTagIds.length > 0 ? (
                <Button variant="outline" size="sm" onClick={() => setSelectedTagIds([])}>
                  Clear Tags
                </Button>
              ) : (
                <Link href="/products">
                  <Button variant="outline" size="sm">
                    Browse All Products
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
