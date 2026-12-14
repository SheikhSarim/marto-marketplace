"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Tag } from "lucide-react";
import { Category } from "@/types";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";

interface CategoryCardProps {
  category: Category;
  className?: string;
}

export function CategoryCard({ category, className }: CategoryCardProps) {
  const imageUrl = (category.image_url || category.image || "").trim() || null;
  const description = category.description?.trim() || "";

  return (
    <Link
      href={`/categories/${encodeURIComponent(category.slug || category.id)}`}
      title={description}
      className={cn(
        "group flex flex-col rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)] hover:shadow-[var(--shadow-level-2)] hover:border-primary/40 transition-all duration-200 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        className,
      )}
    >
      <div className="relative aspect-[4/3] w-full bg-surface-container-low overflow-hidden">
        <SafeImage
          key={imageUrl || category.id}
          src={imageUrl}
          alt={category.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          containerClassName="bg-gradient-to-br from-surface-container-low to-surface-container"
          fallbackIcon={<Tag className="w-6 h-6 text-primary/50" />}
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-3.5 py-3 flex-1">
        <div className="min-w-0">
          <h3 className="font-display font-semibold text-sm text-on-surface leading-snug truncate group-hover:text-primary transition-colors">
            {category.name}
          </h3>
          {description && (
            <p className="text-xs text-text-muted truncate mt-0.5">
              {description}
            </p>
          )}
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-text-muted/70 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>
    </Link>
  );
}
