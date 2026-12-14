"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Tag } from "lucide-react";
import { Category } from "@/types";
import { CategoryCard } from "@/components/storefront/CategoryCard";
import { ErrorState } from "@/components/ui/ErrorState";
import { FeatureUnavailable } from "@/components/ui/FeatureUnavailable";
import { isApiNotAvailableError } from "@/lib/api/errors";

interface CategorySliderProps {
  categories: Category[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function CategorySlider({
  categories,
  isLoading,
  error,
  onRetry,
}: CategorySliderProps) {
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
    updateScrollControls();
    const el = trackRef.current;
    if (!el) return;

    const handleResize = () => updateScrollControls();
    window.addEventListener("resize", handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => updateScrollControls());
      observer.observe(el);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [categories.length, isLoading, updateScrollControls]);

  const handleSlide = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.75));
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  const showArrowControls = canScrollLeft || canScrollRight;

  return (
    <section className="marto-container pt-10 pb-4 overflow-x-hidden">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-2 min-w-0">
          <Tag className="w-4 h-4 text-primary shrink-0" />
          <h2 className="font-display font-bold text-lg sm:text-xl text-on-surface truncate">
            Shop by Category
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {showArrowControls && (
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSlide("prev")}
                disabled={!canScrollLeft}
                aria-label="Scroll categories left"
                className="w-8 h-8 rounded-full border border-border-slate bg-surface-card text-on-surface hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center transition-colors shadow-[var(--shadow-level-1)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSlide("next")}
                disabled={!canScrollRight}
                aria-label="Scroll categories right"
                className="w-8 h-8 rounded-full border border-border-slate bg-surface-card text-on-surface hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center transition-colors shadow-[var(--shadow-level-1)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <Link
            href="/products"
            className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>All products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-hidden pb-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="w-[160px] sm:w-[196px] md:w-[216px] lg:w-[228px] shrink-0 rounded-2xl border border-border-slate bg-surface-card overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] w-full bg-surface-container-low" />
              <div className="px-3.5 py-3 space-y-1.5">
                <div className="h-4 w-2/3 rounded bg-surface-container-low" />
                <div className="h-3 w-1/2 rounded bg-surface-container-low" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        isApiNotAvailableError(error) ? (
          <FeatureUnavailable
            title="Categories Service Pending"
            description={error.message}
            endpointHint={`${error.method} ${error.path}`}
          />
        ) : (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : "Unable to fetch categories."
            }
            onRetry={onRetry}
          />
        )
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-border-slate bg-surface-card px-5 py-6 text-sm text-text-muted">
          Categories will appear here once published by platform administrators.
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScrollControls}
          className="flex flex-nowrap items-stretch gap-3.5 sm:gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory py-1 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          role="region"
          aria-label="Product categories slider"
        >
          {categories.map((cat) => (
            <CategoryCard
              key={cat.id}
              category={cat}
              className="w-[160px] sm:w-[196px] md:w-[216px] lg:w-[228px] shrink-0 snap-start"
            />
          ))}
        </div>
      )}
    </section>
  );
}
