"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  MapPin,
  Star,
  Package,
  ArrowUpRight,
  Tag,
} from "lucide-react";
import { Shop } from "@/types";
import { ShopAvatar, ShopCoverBanner } from "@/components/ui/ShopMedia";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function formatShopProductCount(count?: number): string | null {
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0)
    return null;
  if (count === 0) return "No active products yet";
  if (count === 1) return "1 product available";
  return `${count} products available`;
}

interface ShopCardProps {
  shop: Shop;
  className?: string;
}

export function ShopCard({ shop, className }: ShopCardProps) {
  const categoryLabel =
    shop.shopCategory?.name ||
    shop.custom_category_name ||
    (shop.category_name && shop.category_name !== "Uncategorized"
      ? shop.category_name
      : "") ||
    (shop.category && shop.category !== "Uncategorized" ? shop.category : "");
  const productCountText = formatShopProductCount(shop.productCount);

  return (
    <Link
      href={`/shops/${encodeURIComponent(shop.id)}`}
      className={cn(
        "group rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)] hover:shadow-[var(--shadow-level-2)] hover:border-border-slate-strong transition-all duration-200 overflow-hidden flex flex-col",
        className,
      )}
    >
      <div className="relative">
        <ShopCoverBanner
          src={
            shop.cover_image_url ||
            shop.coverImageUrl ||
            shop.coverImage ||
            shop.cover_image
          }
          name={shop.name}
          className="h-28 border-b border-border-slate"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />

        {shop.is_featured && (
          <div className="absolute top-3 right-3 pointer-events-none">
            <Badge
              variant="amber"
              size="sm"
              className="shadow-xs bg-amber-50/95 backdrop-blur-xs"
            >
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              <span>Featured</span>
            </Badge>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col gap-3">
        <div className="flex items-start gap-3.5">
          <ShopAvatar
            src={shop.logo_url || shop.logoUrl || shop.logo}
            name={shop.name}
            size="lg"
            className="-mt-10 shadow-sm ring-2 ring-surface-card shrink-0"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display font-semibold text-base text-on-surface truncate group-hover:text-primary transition-colors">
                {shop.name}
              </h3>
              <ShieldCheck
                className="w-4 h-4 text-primary shrink-0"
                aria-label="Verified merchant"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              {shop.city && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{shop.city}</span>
                </span>
              )}
              {categoryLabel && (
                <span className="inline-flex items-center gap-1 min-w-0 text-on-surface-variant font-medium">
                  <Tag className="w-3 h-3 text-primary shrink-0" />
                  <span className="truncate">{categoryLabel}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {shop.description && (
          <p className="text-xs text-text-muted line-clamp-2 leading-relaxed">
            {shop.description}
          </p>
        )}

        <div className="mt-auto pt-3 border-t border-border-slate/70 flex items-center justify-between gap-2 text-xs">
          {productCountText ? (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-medium tabular-nums",
                shop.productCount === 0
                  ? "text-text-subtle"
                  : "text-on-surface-variant",
              )}
            >
              <Package className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{productCountText}</span>
            </span>
          ) : (
            <span className="text-text-subtle font-medium">
              Verified Storefront
            </span>
          )}

          <span className="inline-flex items-center gap-0.5 font-semibold text-primary group-hover:translate-x-0.5 transition-transform shrink-0">
            <span>Visit</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ShopCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border-slate bg-surface-card overflow-hidden animate-pulse">
      <div className="h-28 w-full bg-surface-container-low border-b border-border-slate" />
      <div className="p-5 space-y-3">
        <div className="flex items-start gap-3.5">
          <div className="w-14 h-14 -mt-10 rounded-2xl bg-surface-container border-2 border-surface-card shrink-0" />
          <div className="flex-1 space-y-2 pt-0.5">
            <div className="h-4 w-2/3 rounded bg-surface-container" />
            <div className="h-3 w-1/2 rounded bg-surface-container-low" />
          </div>
        </div>
        <div className="pt-3 border-t border-border-slate/70 flex items-center justify-between">
          <div className="h-3 w-28 rounded bg-surface-container-low" />
          <div className="h-3 w-12 rounded bg-surface-container-low" />
        </div>
      </div>
    </div>
  );
}
