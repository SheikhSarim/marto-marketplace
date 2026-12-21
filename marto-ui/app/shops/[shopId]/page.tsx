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
  usePublicProducts,
  usePublicShopCollections,
  usePublicShopDetail,
} from "@/hooks/queries/useMarketplaceQueries";
import { ApiError } from "@/lib/api/errors";

export default function ShopStorefrontPage() {
  const params = useParams<{ shopId: string }>();
  const shopId = params?.shopId ? decodeURIComponent(params.shopId) : "";
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>("");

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
  const {
    data: productsRes,
    isLoading: productsLoading,
    error: productsError,
    refetch: refetchProducts,
  } = usePublicProducts(
    {
      shopId,
      status: "ACTIVE",
      ...(selectedCollectionId
        ? { shop_category_id: selectedCollectionId }
        : {}),
    },
    canFetchRelated,
  );

  const shop = shopRes?.data;
  const collections = (collectionsRes?.data || []).filter(
    (c) => c.status === "ACTIVE",
  );

  // Guard against unrelated products if the backend does not filter GET /products by shop_id
  const products = useMemo(() => {
    const list = productsRes?.data || [];
    if (!shopId) return list;
    const hasShopIdMetadata = list.some((p) => Boolean(p.shopId));
    if (!hasShopIdMetadata) return list;
    return list.filter((p) => p.shopId === shopId);
  }, [productsRes?.data, shopId]);

  const inferredShopName =
    shop?.name || products[0]?.shopName || "Merchant Storefront";
  const inferredCity = shop?.city || products[0]?.shopCity;
  const categoryLabel =
    shop?.shopCategory?.name ||
    shop?.custom_category_name ||
    (shop?.category_name && shop.category_name !== "Uncategorized"
      ? shop.category_name
      : "") ||
    (shop?.category && shop.category !== "Uncategorized" ? shop.category : "");
  const productCountText = formatShopProductCount(
    typeof shop?.productCount === "number" ? shop.productCount : undefined,
  );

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
                    src={
                      shop?.logo_url ||
                      shop?.logoUrl ||
                      shop?.logo ||
                      products[0]?.shopLogo
                    }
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

                    {shop?.deliveryInfo && (
                      <p className="text-xs text-text-muted inline-flex items-center gap-1.5 pt-1">
                        <Truck className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span>{shop.deliveryInfo}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Shop Collections Tabs */}
            {collections.length > 0 && (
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
                  All Items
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
            )}

            {/* Products */}
            {productsLoading ? (
              <ProductGridSkeleton count={8} />
            ) : productsError ? (
              <ErrorState
                title="Unable to load storefront products"
                message={
                  productsError instanceof Error
                    ? productsError.message
                    : "Could not load products for this storefront."
                }
                onRetry={() => refetchProducts()}
              />
            ) : products.length === 0 ? (
              <EmptyState
                title={
                  selectedCollectionId
                    ? "No active products in this collection"
                    : "No active products yet"
                }
                description="Check back soon or browse other verified Marto merchants."
                action={
                  selectedCollectionId ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCollectionId("")}
                    >
                      Show All Store Items
                    </Button>
                  ) : (
                    <Link href="/shops">
                      <Button variant="outline" size="sm">
                        Browse Other Shops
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
          </>
        )}
      </div>
    </StorefrontShell>
  );
}
