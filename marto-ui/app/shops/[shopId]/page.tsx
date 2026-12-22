"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ShieldCheck,
  MapPin,
  Star,
  Tag,
  Package,
  Truck,
  Store,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  X,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductCard } from "@/components/storefront/ProductCard";
import { formatShopProductCount } from "@/components/storefront/ShopCard";
import { ProductGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ShopAvatar, ShopCoverBanner } from "@/components/ui/ShopMedia";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  usePublicShopCollections,
  usePublicShopDetail,
} from "@/hooks/queries/useMarketplaceQueries";
import { ApiError } from "@/lib/api/errors";
import { formatPKR } from "@/lib/format";
import { ShopOpeningHours } from "@/types";

type StorefrontSortOption =
  | "default"
  | "price_asc"
  | "price_desc"
  | "name_asc"
  | "newest";

const DAY_ORDER: Array<keyof ShopOpeningHours> = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const DAY_LABELS: Record<keyof ShopOpeningHours, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

function getTodayKey(): keyof ShopOpeningHours {
  const map: Array<keyof ShopOpeningHours> = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  return map[new Date().getDay()] ?? "monday";
}

function formatCharge(
  value: number | string | null | undefined,
): string | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numeric)) return null;
  return formatPKR(numeric);
}

export default function ShopStorefrontPage() {
  const params = useParams<{ shopId: string }>();
  const shopId = params?.shopId ? decodeURIComponent(params.shopId) : "";
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<StorefrontSortOption>("default");
  const [hoursExpanded, setHoursExpanded] = useState<boolean>(false);

  const {
    data: shopRes,
    isLoading: shopLoading,
    error: shopError,
    refetch: refetchShop,
  } = usePublicShopDetail(shopId);

  const isInvalidShop =
    shopError instanceof ApiError && shopError.statusCode === 400;
  const isShopNotFound =
    shopError instanceof ApiError && shopError.statusCode === 404;
  const isTerminalShopError = isInvalidShop || isShopNotFound;

  const canFetchRelated = Boolean(shopId) && !isTerminalShopError;

  const { data: collectionsRes } = usePublicShopCollections(
    shopId,
    canFetchRelated,
  );

  const shop = shopRes?.data;
  const collections = (collectionsRes?.data || []).filter(
    (c) => c.status === "ACTIVE",
  );

  // Render products directly from GET /api/v1/shops/{shopId} (data.products)
  const allProducts = useMemo(() => shop?.products ?? [], [shop?.products]);

  const shippingOptions = useMemo(
    () =>
      (shop?.shipping_options ?? []).filter((opt) => opt.isEnabled !== false),
    [shop?.shipping_options],
  );

  // Client-side collection filter, keyword search, and sort over data.products
  const filteredProducts = useMemo(() => {
    let list = [...allProducts];

    if (selectedCollectionId) {
      list = list.filter((p) => {
        if (p.shop_category_ids?.includes(selectedCollectionId)) return true;
        if (p.shop_categories?.some((c) => c.id === selectedCollectionId))
          return true;
        if (
          p.primary_category_id === selectedCollectionId ||
          p.categoryId === selectedCollectionId
        ) {
          return true;
        }
        return false;
      });
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand && p.brand.toLowerCase().includes(q)) ||
          (p.primaryCategoryName &&
            p.primaryCategoryName.toLowerCase().includes(q)) ||
          (p.tags && p.tags.some((t) => t.toLowerCase().includes(q))),
      );
    }

    switch (sortBy) {
      case "price_asc":
        list.sort((a, b) => a.finalPrice - b.finalPrice);
        break;
      case "price_desc":
        list.sort((a, b) => b.finalPrice - a.finalPrice);
        break;
      case "name_asc":
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "newest":
        list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        break;
      default:
        break;
    }

    return list;
  }, [allProducts, selectedCollectionId, searchQuery, sortBy]);

  const inferredShopName = shop?.name || "Merchant Storefront";
  const inferredCity = shop?.city;
  const categoryLabel =
    shop?.shopCategory?.name ||
    shop?.custom_category_name ||
    (shop?.category_name && shop.category_name !== "Uncategorized"
      ? shop.category_name
      : "") ||
    (shop?.category && shop.category !== "Uncategorized" ? shop.category : "");
  const resolvedProductCount =
    typeof shop?.productCount === "number"
      ? shop.productCount
      : shop
        ? allProducts.length
        : undefined;
  const productCountText = formatShopProductCount(resolvedProductCount);

  const openingHoursEntries = useMemo(() => {
    const raw = shop?.opening_hours;
    if (!raw || typeof raw !== "object") return [];
    return DAY_ORDER.filter(
      (day) => raw[day] && typeof raw[day] === "object",
    ).map((day) => ({
      day,
      label: DAY_LABELS[day],
      entry: raw[day],
    }));
  }, [shop?.opening_hours]);

  const todayKey = getTodayKey();
  const todayHours = openingHoursEntries.find((d) => d.day === todayKey);
  const deliveryText = shop?.delivery_information || shop?.deliveryInfo || "";

  const hasActiveFilter = Boolean(selectedCollectionId || searchQuery.trim());

  const resetFilters = () => {
    setSelectedCollectionId("");
    setSearchQuery("");
    setSortBy("default");
  };

  return (
    <StorefrontShell>
      <div className="marto-container py-8 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-text-muted">
          <Link
            href="/shops"
            className="inline-flex items-center gap-1.5 hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Verified Shops</span>
          </Link>
          <span className="text-border-slate-strong">·</span>
          <Link
            href="/products"
            className="hover:text-primary transition-colors"
          >
            Browse Catalog
          </Link>
        </div>

        {isTerminalShopError ? (
          <div className="rounded-3xl border border-border-slate bg-surface-card p-8 sm:p-12 shadow-[var(--shadow-level-1)] text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-surface-container-low border border-border-slate text-text-muted flex items-center justify-center">
              <Store className="w-7 h-7 opacity-60" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h1 className="font-display font-bold text-2xl text-on-surface">
                {isInvalidShop
                  ? "Invalid Storefront Link"
                  : "Storefront Not Found"}
              </h1>
              <p className="text-sm text-text-muted">
                {isInvalidShop
                  ? "The storefront identifier in this URL is not a valid shop UUID."
                  : "This storefront may be inactive, suspended, or no longer publicly available on Marto."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link href="/shops">
                <Button variant="pill" size="sm">
                  Back to Verified Shops
                </Button>
              </Link>
              <Link href="/products">
                <Button variant="outline" size="sm" className="rounded-full">
                  Browse Catalog
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Shop Banner Card */}
            {shopLoading ? (
              <div className="rounded-3xl border border-border-slate bg-surface-card overflow-hidden animate-pulse">
                <div className="h-36 sm:h-48 w-full bg-surface-container-low border-b border-border-slate" />
                <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end gap-5">
                  <div className="w-18 h-18 -mt-12 sm:-mt-14 rounded-2xl bg-surface-container border-4 border-surface-card shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-7 w-1/3 rounded bg-surface-container" />
                    <div className="h-4 w-1/2 rounded bg-surface-container-low" />
                  </div>
                </div>
              </div>
            ) : shopError && !shop ? (
              <ErrorState
                title="Unable to load storefront details"
                message={
                  shopError instanceof Error
                    ? shopError.message
                    : "Could not retrieve this storefront right now."
                }
                onRetry={() => refetchShop()}
              />
            ) : (
              <div className="rounded-3xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)] overflow-hidden">
                <div className="relative">
                  <ShopCoverBanner
                    src={
                      shop?.cover_image_url ||
                      shop?.coverImageUrl ||
                      shop?.coverImage ||
                      shop?.cover_image
                    }
                    name={inferredShopName}
                    className="h-36 sm:h-48 border-b border-border-slate"
                  />
                  {shop?.is_featured && (
                    <div className="absolute top-4 right-4 pointer-events-none">
                      <Badge
                        variant="amber"
                        size="md"
                        className="shadow-sm bg-amber-50/95 backdrop-blur-xs"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>Featured Storefront</span>
                      </Badge>
                    </div>
                  )}
                </div>

                <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end gap-5">
                  <ShopAvatar
                    src={shop?.logo_url || shop?.logoUrl || shop?.logo}
                    name={inferredShopName}
                    size="xl"
                    className="-mt-12 sm:-mt-14 shadow-md ring-4 ring-surface-card"
                  />
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
                        {inferredShopName}
                      </h1>
                      <ShieldCheck
                        className="w-5 h-5 text-primary shrink-0"
                        aria-label="Verified merchant"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-muted">
                      {inferredCity && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Dispatches from {inferredCity}</span>
                        </span>
                      )}
                      {categoryLabel && (
                        <span className="inline-flex items-center gap-1 font-medium text-on-surface-variant">
                          <Tag className="w-3.5 h-3.5 text-primary" />
                          <span>{categoryLabel}</span>
                        </span>
                      )}
                      {productCountText && (
                        <span className="inline-flex items-center gap-1 font-medium text-on-surface-variant tabular-nums">
                          <Package className="w-3.5 h-3.5 text-primary" />
                          <span>{productCountText}</span>
                        </span>
                      )}
                    </div>

                    {shop?.description && (
                      <p className="text-sm text-on-surface-variant max-w-2xl leading-relaxed">
                        {shop.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                      {deliveryText && (
                        <p className="text-xs text-text-muted inline-flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span>{deliveryText}</span>
                        </p>
                      )}

                      {openingHoursEntries.length > 0 && todayHours ? (
                        <button
                          type="button"
                          onClick={() => setHoursExpanded((prev) => !prev)}
                          className="text-xs text-text-muted hover:text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          aria-expanded={hoursExpanded}
                        >
                          <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span>
                            Today ({todayHours.label}):{" "}
                            <strong className="font-semibold text-on-surface-variant">
                              {todayHours.entry.is_closed
                                ? "Closed"
                                : `${todayHours.entry.open || "—"} – ${todayHours.entry.close || "—"}`}
                            </strong>
                          </span>
                          {hoursExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ) : shop?.openingHours ? (
                        <p className="text-xs text-text-muted inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span>{shop.openingHours}</span>
                        </p>
                      ) : null}
                    </div>

                    {hoursExpanded && openingHoursEntries.length > 0 && (
                      <div className="mt-2 rounded-xl border border-border-slate bg-surface-page p-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-[11px]">
                        {openingHoursEntries.map(({ day, label, entry }) => (
                          <div
                            key={day}
                            className={`rounded-lg px-2.5 py-1.5 border ${
                              day === todayKey
                                ? "border-primary/40 bg-primary/5"
                                : "border-border-slate/70 bg-surface-card"
                            }`}
                          >
                            <p className="font-semibold text-on-surface">
                              {label}
                            </p>
                            <p className="text-text-muted tabular-nums">
                              {entry.is_closed
                                ? "Closed"
                                : `${entry.open || "—"}–${entry.close || "—"}`}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Shipping Options Strip */}
            {!shopLoading && shippingOptions.length > 0 && (
              <section
                aria-label="Shipping options"
                className="rounded-2xl border border-border-slate bg-surface-card p-4 sm:p-5 shadow-[var(--shadow-level-1)] space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  <Truck className="w-3.5 h-3.5 text-primary" />
                  <span>Shipping Options</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {shippingOptions.map((option) => {
                    const sameCity = formatCharge(option.sameCityCharge);
                    const nationwide = formatCharge(option.nationwideCharge);

                    return (
                      <div
                        key={option.id}
                        className="flex items-center gap-3 rounded-xl border border-border-slate bg-surface-page/70 p-3 min-w-0"
                      >
                        <ShopAvatar
                          src={option.logoUrl}
                          name={option.companyName}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-semibold text-on-surface truncate">
                              {option.companyName}
                            </p>
                            {option.isDefault && (
                              <Badge variant="success" size="sm">
                                Default
                              </Badge>
                            )}
                          </div>
                          {(sameCity || nationwide) && (
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-text-muted tabular-nums">
                              {sameCity && <span>Same city: {sameCity}</span>}
                              {sameCity && nationwide && (
                                <span className="text-border-slate-strong">
                                  ·
                                </span>
                              )}
                              {nationwide && (
                                <span>Nationwide: {nationwide}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Collection Filter Pills + Search / Sort Controls */}
            {!shopLoading &&
              !shopError &&
              (collections.length > 0 || allProducts.length > 0) && (
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  {collections.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCollectionId("")}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          selectedCollectionId === ""
                            ? "bg-primary-container text-on-primary border-primary-container"
                            : "bg-surface-card text-on-surface border-border-slate hover:border-primary"
                        }`}
                      >
                        All Items ({allProducts.length})
                      </button>
                      {collections.map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => setSelectedCollectionId(col.id)}
                          className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            selectedCollectionId === col.id
                              ? "bg-primary-container text-on-primary border-primary-container"
                              : "bg-surface-card text-on-surface border-border-slate hover:border-primary"
                          }`}
                        >
                          {col.name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-medium text-text-muted tabular-nums">
                      Showing {filteredProducts.length} of {allProducts.length}{" "}
                      {allProducts.length === 1 ? "product" : "products"}
                    </p>
                  )}

                  {allProducts.length > 0 && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:shrink-0">
                      <div className="relative flex items-center">
                        <Search className="w-3.5 h-3.5 text-text-subtle absolute left-3 pointer-events-none" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Filter store items..."
                          aria-label="Filter store products"
                          className="h-9 w-full sm:w-52 pl-8 pr-8 rounded-full border border-border-slate bg-surface-card text-xs text-on-surface placeholder:text-text-subtle focus:outline-none focus:ring-2 focus:ring-primary-container/25 focus:border-primary-container transition-all"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear search"
                            className="absolute right-2.5 p-0.5 text-text-muted hover:text-on-surface cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <select
                        value={sortBy}
                        onChange={(e) =>
                          setSortBy(e.target.value as StorefrontSortOption)
                        }
                        aria-label="Sort store products"
                        className="h-9 px-3 rounded-full border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/25 focus:border-primary-container cursor-pointer"
                      >
                        <option value="default">Sort: Default</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                        <option value="name_asc">Name: A–Z</option>
                        <option value="newest">Newest First</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

            {/* Products Grid */}
            {shopLoading ? (
              <ProductGridSkeleton count={8} />
            ) : shopError && !shop ? null : allProducts.length === 0 ? (
              <EmptyState
                title="No active products yet"
                description="Check back soon or browse other verified Marto merchants."
                action={
                  <Link href="/shops">
                    <Button variant="outline" size="sm">
                      Browse Other Shops
                    </Button>
                  </Link>
                }
              />
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                title={
                  selectedCollectionId && !searchQuery.trim()
                    ? "No active products in this collection"
                    : "No matching products found"
                }
                description="Try clearing your search or selecting another collection."
                action={
                  hasActiveFilter ? (
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      Show All Store Items
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    hideShopAttribution
                    showStockStatus
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </StorefrontShell>
  );
}
