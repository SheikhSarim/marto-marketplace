"use client";

import React from "react";
import { Store } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { appendImageCacheBuster, cn, getShopInitials } from "@/lib/utils";

type ShopAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const AVATAR_SIZE_STYLES: Record<
  ShopAvatarSize,
  { box: string; sizes: string; text: string }
> = {
  xs: { box: "w-5 h-5 rounded-full", sizes: "20px", text: "text-[9px]" },
  sm: { box: "w-9 h-9 rounded-xl", sizes: "36px", text: "text-xs" },
  md: { box: "w-11 h-11 rounded-xl", sizes: "44px", text: "text-sm" },
  lg: { box: "w-14 h-14 rounded-2xl", sizes: "56px", text: "text-base" },
  xl: {
    box: "w-16 h-16 sm:w-18 sm:h-18 rounded-2xl",
    sizes: "72px",
    text: "text-lg",
  },
};

interface ShopAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: ShopAvatarSize;
  cacheVersion?: number | string | null;
  className?: string;
  imageClassName?: string;
}

export function ShopAvatar({
  src,
  name,
  size = "md",
  cacheVersion,
  className,
  imageClassName,
}: ShopAvatarProps) {
  const cfg = AVATAR_SIZE_STYLES[size];
  const resolvedSrc = appendImageCacheBuster(src, cacheVersion);
  const initials = getShopInitials(name);
  const alt = name?.trim() ? `${name.trim()} logo` : "Shop logo";

  return (
    <div
      className={cn(
        "relative border border-border-slate bg-surface-page overflow-hidden shrink-0",
        cfg.box,
        className,
      )}
    >
      <SafeImage
        key={resolvedSrc || `shop-monogram-${initials}`}
        src={resolvedSrc}
        alt={alt}
        fill
        sizes={cfg.sizes}
        className={cn("object-cover", imageClassName)}
        containerClassName="bg-gradient-to-br from-primary/12 via-primary/6 to-surface-container-low text-primary"
        fallbackIcon={
          <span
            className={cn(
              "font-display font-bold tracking-tight text-primary select-none leading-none",
              cfg.text,
            )}
          >
            {initials}
          </span>
        }
      />
    </div>
  );
}

interface ShopCoverBannerProps {
  src?: string | null;
  name?: string | null;
  cacheVersion?: number | string | null;
  className?: string;
  sizes?: string;
  children?: React.ReactNode;
}

export function ShopCoverBanner({
  src,
  name,
  cacheVersion,
  className,
  sizes = "1200px",
  children,
}: ShopCoverBannerProps) {
  const resolvedSrc = appendImageCacheBuster(src, cacheVersion);
  const initials = getShopInitials(name);
  const alt = name?.trim()
    ? `${name.trim()} cover banner`
    : "Shop cover banner";

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-surface-container-low",
        className,
      )}
    >
      <SafeImage
        key={resolvedSrc || `shop-cover-${initials}`}
        src={resolvedSrc}
        alt={alt}
        fill
        sizes={sizes}
        className="object-cover"
        containerClassName="bg-gradient-to-br from-primary/12 via-surface-container-low to-primary/5 text-primary/40"
        fallbackIcon={
          <div className="flex flex-col items-center justify-center gap-1.5 text-primary/45">
            <Store className="w-8 h-8" />
            <span className="font-display text-xs font-bold tracking-widest uppercase">
              {initials}
            </span>
          </div>
        }
      />
      {children}
    </div>
  );
}
