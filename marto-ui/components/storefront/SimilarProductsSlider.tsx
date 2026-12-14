'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Product } from '@/types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/button';

interface SimilarProductsSliderProps {
  productId: string;
  primaryCategoryId?: string;
  products: Product[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function SimilarProductsSlider({
  productId,
  primaryCategoryId,
  products,
  isLoading,
  error,
  onRetry,
}: SimilarProductsSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollControls = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (el) {
      el.scrollTo({ left: 0 });
    }
    updateScrollControls();
  }, [productId, updateScrollControls]);

  useEffect(() => {
    updateScrollControls();
    const el = trackRef.current;
    if (!el) return;

    const handleResize = () => updateScrollControls();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updateScrollControls());
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [products.length, isLoading, updateScrollControls]);

  const handleSlide = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.75));
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  const showArrowControls = canScrollLeft || canScrollRight;

  return (
    <section className="pt-8 border-t border-border-slate space-y-5 overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-on-surface">
            Similar Products
          </h2>
          <p className="text-sm text-text-muted mt-0.5">
            Related products in this category matched by shared attributes and popularity.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {showArrowControls && (
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSlide('prev')}
                disabled={!canScrollLeft}
                aria-label="Scroll similar products left"
                className="w-8 h-8 rounded-full border border-border-slate bg-surface-card text-on-surface hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center transition-colors shadow-[var(--shadow-level-1)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSlide('next')}
                disabled={!canScrollRight}
                aria-label="Scroll similar products right"
                className="w-8 h-8 rounded-full border border-border-slate bg-surface-card text-on-surface hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center transition-colors shadow-[var(--shadow-level-1)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {primaryCategoryId && (
            <Link
              href={`/products?primary_category_id=${encodeURIComponent(primaryCategoryId)}`}
              className="text-sm font-semibold text-primary hover:underline whitespace-nowrap"
            >
              Browse category
            </Link>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-nowrap gap-4 sm:gap-5 overflow-hidden pb-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="w-[220px] sm:w-[248px] md:w-[264px] lg:w-[280px] shrink-0 rounded-2xl border border-border-slate bg-surface-card overflow-hidden animate-pulse"
            >
              <div className="aspect-square bg-surface-container-low" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-1/3 rounded bg-surface-container-low" />
                <div className="h-4 w-4/5 rounded bg-surface-container" />
                <div className="h-4 w-1/2 rounded bg-surface-container-low" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load similar products"
          message={
            error instanceof Error
              ? error.message
              : 'Could not retrieve similar products right now.'
          }
          onRetry={onRetry}
        />
      ) : products.length === 0 ? (
        <EmptyState
          title="No similar products found"
          description="Explore the Marketplace Catalog to discover more listings across verified shops."
          action={
            <Link href="/products">
              <Button variant="outline" size="sm">
                Browse Catalog
              </Button>
            </Link>
          }
        />
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScrollControls}
          className="flex flex-nowrap items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory py-1 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          role="region"
          aria-label="Similar products carousel"
        >
          {products.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
              className="w-[220px] sm:w-[248px] md:w-[264px] lg:w-[280px] shrink-0 snap-start"
            />
          ))}
        </div>
      )}
    </section>
  );
}
