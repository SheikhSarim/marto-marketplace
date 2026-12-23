"use client";

import React from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Store,
  MapPin,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Info,
  AlertTriangle,
  RefreshCw,
  Loader2,
  UserCheck,
  ShieldCheck,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { SafeImage } from "@/components/ui/SafeImage";
import { ShopAvatar } from "@/components/ui/ShopMedia";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useCart } from "@/providers/CartContext";
import { formatPKR } from "@/lib/format";

export default function CartPage() {
  const {
    mode,
    items,
    shopGroups,
    validation,
    itemsCount,
    subtotal,
    isLoading,
    isSyncing,
    syncError,
    cartError,
    isClearing,
    isItemUpdating,
    updateQuantity,
    removeFromCart,
    clearCart,
    refreshCart,
    retryGuestSync,
  } = useCart();

  const hasValidationErrors = !validation.isValid;
  const canProceedToCheckout =
    mode !== "restricted" &&
    items.length > 0 &&
    !hasValidationErrors &&
    !isSyncing &&
    !isLoading;

  return (
    <StorefrontShell>
      <div className="marto-container py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
              Shopping Bag
            </h1>
            <p className="text-sm text-text-muted mt-1">
              Review items across one or more verified merchants with live
              pricing and stock validation.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {mode === "customer" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Synced Account Cart</span>
              </span>
            )}
            {mode !== "restricted" && items.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                disabled={isClearing}
                onClick={() => void clearCart()}
              >
                {isClearing ? "Clearing..." : "Clear Cart"}
              </Button>
            )}
          </div>
        </div>

        {/* Sync Progress Banner */}
        {isSyncing && (
          <div className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 flex items-center gap-3 text-sm text-primary">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span className="font-medium">
              Synchronizing your saved guest items with your customer cart...
            </span>
          </div>
        )}

        {/* Sync Error Retry Banner */}
        {syncError && (
          <div
            role="alert"
            className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Guest cart sync needs a retry</p>
                <p className="text-xs text-amber-900/85 mt-0.5">{syncError}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSyncing}
              onClick={() => void retryGuestSync()}
              className="border-amber-300 bg-white shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
              />
              <span>Retry Sync</span>
            </Button>
          </div>
        )}

        {/* Cart API Error Banner */}
        {cartError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Unable to refresh shopping bag</p>
                <p className="text-xs text-rose-800 mt-0.5">{cartError}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshCart()}
              className="border-rose-200 bg-white shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </Button>
          </div>
        )}

        {/* Role Restriction State */}
        {mode === "restricted" ? (
          <EmptyState
            icon={<UserCheck className="w-6 h-6" />}
            title="Customer Account Required"
            description="Shopping bag and checkout preview are available strictly for customer accounts. Please sign in as a customer to continue."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link href="/customer/login?from=/cart">
                  <Button variant="pill" size="sm">
                    Customer Sign In
                  </Button>
                </Link>
                <Link href="/products">
                  <Button variant="outline" size="sm">
                    Continue Shopping
                  </Button>
                </Link>
              </div>
            }
          />
        ) : isLoading && items.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
            <div className="lg:col-span-8 space-y-4">
              <div className="h-48 rounded-2xl bg-surface-container-low border border-border-slate" />
              <div className="h-48 rounded-2xl bg-surface-container-low border border-border-slate" />
            </div>
            <div className="lg:col-span-4 h-64 rounded-2xl bg-surface-container-low border border-border-slate" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="w-6 h-6" />}
            title="Your shopping bag is empty"
            description="Add items from any verified Marto storefront to review them here."
            action={
              <Link href="/products">
                <Button variant="pill" size="sm">
                  Continue Shopping
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Multi-vendor shop-grouped items */}
            <div className="lg:col-span-8 space-y-5">
              {hasValidationErrors && validation.issues.length > 0 && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 sm:p-5 space-y-2 text-rose-900"
                >
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <AlertTriangle className="w-4 h-4 text-status-danger shrink-0" />
                    <span>
                      Cart validation issues must be resolved before checkout
                    </span>
                  </div>
                  <ul className="list-disc pl-5 text-xs text-rose-800 space-y-1">
                    {validation.issues.map((issue, idx) => (
                      <li
                        key={`${issue.code || "issue"}-${issue.itemId || idx}`}
                      >
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {shopGroups.map((group) => (
                <section
                  key={group.shopId}
                  className="rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)] overflow-hidden"
                >
                  <div className="px-4 sm:px-5 py-3.5 bg-surface-page border-b border-border-slate flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ShopAvatar
                        src={group.shopLogo}
                        name={group.shopName}
                        size="sm"
                        className="rounded-full"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Store className="w-4 h-4 text-primary shrink-0" />
                          {group.shopId && group.shopId !== "unavailable" ? (
                            <Link
                              href={`/shops/${encodeURIComponent(group.shopId)}`}
                              className="font-display font-semibold text-base text-on-surface hover:text-primary transition-colors truncate"
                            >
                              {group.shopName}
                            </Link>
                          ) : (
                            <span className="font-display font-semibold text-base text-on-surface truncate">
                              {group.shopName}
                            </span>
                          )}
                        </div>
                        {group.shopCity && (
                          <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            <span>Dispatches from {group.shopCity}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge
                        variant="default"
                        size="sm"
                        className="tabular-nums"
                      >
                        {group.items.reduce((sum, i) => sum + i.quantity, 0)}{" "}
                        {group.items.reduce((sum, i) => sum + i.quantity, 0) ===
                        1
                          ? "item"
                          : "items"}
                      </Badge>
                      <span className="text-sm font-bold text-on-surface tabular-nums">
                        {formatPKR(group.subtotal)}
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-border-slate">
                    {group.items.map((item) => {
                      const updating = isItemUpdating(item.id);
                      const hasItemIssue =
                        !item.isValid ||
                        item.issues.length > 0 ||
                        !item.isAvailable;
                      const maxStock =
                        typeof item.stock === "number" && item.stock > 0
                          ? item.stock
                          : null;
                      const atMaxStock =
                        maxStock !== null && item.quantity >= maxStock;

                      return (
                        <div
                          key={item.id}
                          className={`p-4 sm:p-5 flex gap-4 ${
                            hasItemIssue ? "bg-rose-50/40" : ""
                          }`}
                        >
                          <Link
                            href={`/products/${encodeURIComponent(item.productId)}`}
                            className="relative w-22 h-22 sm:w-24 sm:h-24 rounded-xl border border-border-slate bg-surface-container-low overflow-hidden shrink-0"
                          >
                            <SafeImage
                              src={item.productImage || undefined}
                              alt={item.productName}
                              fill
                              sizes="96px"
                            />
                          </Link>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <Link
                                  href={`/products/${encodeURIComponent(item.productId)}`}
                                  className="font-display font-semibold text-base text-on-surface hover:text-primary transition-colors line-clamp-2"
                                >
                                  {item.productName}
                                </Link>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted tabular-nums">
                                  <span>
                                    Unit price:{" "}
                                    <strong className="text-on-surface font-semibold">
                                      {item.effectivePrice !== null
                                        ? formatPKR(item.effectivePrice)
                                        : "Price unavailable"}
                                    </strong>
                                  </span>
                                  {item.originalPrice &&
                                    item.effectivePrice !== null &&
                                    item.originalPrice >
                                      item.effectivePrice && (
                                      <span className="line-through text-text-subtle">
                                        {formatPKR(item.originalPrice)}
                                      </span>
                                    )}
                                  {item.isPrepaidOnly && (
                                    <Badge variant="info" size="sm">
                                      Prepaid Only
                                    </Badge>
                                  )}
                                  {maxStock !== null && item.isAvailable && (
                                    <span className="text-text-subtle">
                                      {maxStock} in stock
                                    </span>
                                  )}
                                </div>
                                {hasItemIssue && (
                                  <div className="space-y-0.5 pt-0.5">
                                    {item.issues.map((issue, idx) => (
                                      <p
                                        key={`${issue.code || "err"}-${idx}`}
                                        className="text-xs font-medium text-status-danger flex items-center gap-1"
                                      >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                        <span>{issue.message}</span>
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={updating}
                                onClick={() => void removeFromCart(item.id)}
                                aria-label={`Remove ${item.productName}`}
                                className="p-1.5 rounded-lg text-text-subtle hover:text-status-danger hover:bg-rose-50 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-4">
                              <div className="inline-flex items-center rounded-xl border border-border-slate bg-surface-page">
                                <button
                                  type="button"
                                  disabled={updating}
                                  onClick={() =>
                                    void updateQuantity(
                                      item.id,
                                      item.quantity - 1,
                                    )
                                  }
                                  aria-label="Decrease quantity"
                                  className="p-2 text-text-muted hover:text-on-surface cursor-pointer disabled:opacity-40"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="min-w-[2.25rem] text-center text-sm font-bold tabular-nums text-on-surface inline-flex items-center justify-center">
                                  {updating ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                                  ) : (
                                    item.quantity
                                  )}
                                </span>
                                <button
                                  type="button"
                                  disabled={
                                    updating || atMaxStock || !item.isAvailable
                                  }
                                  onClick={() =>
                                    void updateQuantity(
                                      item.id,
                                      item.quantity + 1,
                                    )
                                  }
                                  aria-label="Increase quantity"
                                  className="p-2 text-text-muted hover:text-on-surface cursor-pointer disabled:opacity-40"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <span className="font-display font-bold text-base text-on-surface tabular-nums">
                                {item.lineTotal !== null
                                  ? formatPKR(item.lineTotal)
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}

              <div className="pt-1">
                <Link href="/products">
                  <Button variant="outline" size="sm" className="rounded-full">
                    Continue Shopping
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right: Order Summary */}
            <aside className="lg:col-span-4 rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-1)] space-y-4 lg:sticky lg:top-24">
              <h2 className="font-display font-bold text-lg text-on-surface">
                Bag Summary ({itemsCount} {itemsCount === 1 ? "item" : "items"})
              </h2>

              <div className="space-y-2.5 text-sm border-t border-border-slate pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">Merchants</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {shopGroups.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">Items Subtotal</span>
                  <span className="font-bold text-on-surface tabular-nums">
                    {formatPKR(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>Delivery Fee</span>
                  <span>Calculated in Checkout Preview</span>
                </div>
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>Platform Fee</span>
                  <span>Calculated in Checkout Preview</span>
                </div>
              </div>

              <div className="rounded-xl bg-surface-page border border-border-slate p-3 flex items-start gap-2 text-xs text-text-muted">
                <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  {mode === "guest"
                    ? "Guest prices are hydrated live from public product APIs. Sign in at checkout to sync your bag and compute authoritative fees."
                    : "Delivery fees, platform fees, and final totals are calculated exclusively by the backend during checkout preview."}
                </span>
              </div>

              {canProceedToCheckout ? (
                <Link href="/checkout" className="block pt-1">
                  <Button variant="pill" size="lg" className="w-full">
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              ) : (
                <div className="space-y-2 pt-1">
                  <Button
                    type="button"
                    variant="pill"
                    size="lg"
                    disabled
                    className="w-full"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  {hasValidationErrors && (
                    <p className="text-xs text-status-danger text-center">
                      Please resolve the cart issues above to unlock checkout.
                    </p>
                  )}
                </div>
              )}

              {mode === "guest" && (
                <p className="text-xs text-text-muted text-center">
                  Already have an account?{" "}
                  <Link
                    href="/customer/login?from=/cart"
                    className="font-semibold text-primary hover:underline"
                  >
                    Sign in to sync your bag
                  </Link>
                </p>
              )}
            </aside>
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
