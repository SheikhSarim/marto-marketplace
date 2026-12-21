'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Store } from 'lucide-react';
import { ShopCard, ShopCardSkeleton } from '@/components/storefront/ShopCard';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { usePublicShops } from '@/hooks/queries/useMarketplaceQueries';
import { ApiError } from '@/lib/api/errors';
import { Shop } from '@/types';

const STOREFRONT_DISPLAY_LIMIT = 6;

export function VerifiedStorefrontsSection() {
  const {
    data: featuredRes,
    isLoading: featuredLoading,
    error: featuredError,
    refetch: refetchFeatured,
  } = usePublicShops({
    featured: true,
    limit: STOREFRONT_DISPLAY_LIMIT,
    sortBy: 'shop.is_featured',
    sortOrder: 'DESC',
  });

  const featuredShops = useMemo(() => featuredRes?.data || [], [featuredRes?.data]);
  const shouldFetchFallback =
    !featuredLoading && !featuredError && featuredShops.length < STOREFRONT_DISPLAY_LIMIT;

  const {
    data: fallbackRes,
    isLoading: fallbackLoading,
    error: fallbackError,
    refetch: refetchFallback,
  } = usePublicShops(
    {
      limit: STOREFRONT_DISPLAY_LIMIT,
      sortBy: 'shop.is_featured',
      sortOrder: 'DESC',
    },
    shouldFetchFallback
  );

  const displayedShops = useMemo(() => {
    const merged: Shop[] = [];
    const seen = new Set<string>();

    for (const shop of featuredShops) {
      if (shop.id && !seen.has(shop.id)) {
        seen.add(shop.id);
        merged.push(shop);
      }
    }

    if (shouldFetchFallback) {
      for (const shop of fallbackRes?.data || []) {
        if (merged.length >= STOREFRONT_DISPLAY_LIMIT) break;
        if (shop.id && !seen.has(shop.id)) {
          seen.add(shop.id);
          merged.push(shop);
        }
      }
    }

    return merged;
  }, [featuredShops, fallbackRes?.data, shouldFetchFallback]);

  const isLoading =
    featuredLoading || (shouldFetchFallback && fallbackLoading && displayedShops.length === 0);
  const blockingError = featuredError || (displayedShops.length === 0 ? fallbackError : null);
  const isValidationError = blockingError instanceof ApiError && blockingError.statusCode === 400;

  return (
    <section className="marto-container py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            <Store className="w-3.5 h-3.5" />
            <span>Approved Independent Sellers</span>
          </div>
          <h2 className="font-display font-bold text-2xl text-on-surface">
            Verified Merchant Storefronts
          </h2>
          <p className="text-sm text-text-muted mt-0.5">
            Discover trusted shops reviewed by Marto across Pakistan.
          </p>
        </div>

        <Link href="/shops">
          <Button variant="outline" size="sm" className="rounded-full">
            <span>All Verified Shops</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {Array.from({ length: STOREFRONT_DISPLAY_LIMIT }).map((_, i) => (
            <ShopCardSkeleton key={i} />
          ))}
        </div>
      ) : blockingError ? (
        <ErrorState
          title={isValidationError ? 'Invalid storefront query' : 'Unable to load storefronts'}
          message={
            blockingError instanceof Error
              ? blockingError.message
              : 'Could not load verified merchant storefronts right now.'
          }
          onRetry={() => {
            refetchFeatured();
            if (shouldFetchFallback) refetchFallback();
          }}
        />
      ) : displayedShops.length === 0 ? (
        <EmptyState
          icon={<Store className="w-6 h-6" />}
          title="No verified storefronts available yet"
          description="Approved merchants will appear here as soon as their shops go live."
          action={
            <Link href="/sell/register">
              <Button variant="pill" size="sm">
                Open Your Shop
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {displayedShops.map((shop) => (
            <ShopCard key={shop.id} shop={shop} />
          ))}
        </div>
      )}
    </section>
  );
}
