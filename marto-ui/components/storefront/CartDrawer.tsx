"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  X,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Store,
  MapPin,
  ArrowRight,
  Info,
  AlertTriangle,
  RefreshCw,
  Loader2,
  UserCheck,
} from "lucide-react";
import { useCart } from "@/providers/CartContext";
import { SafeImage } from "@/components/ui/SafeImage";
import { ShopAvatar } from "@/components/ui/ShopMedia";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPKR } from "@/lib/format";

export function CartDrawer() {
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
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeFromCart,
    clearCart,
    refreshCart,
    retryGuestSync,
  } = useCart();

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  const hasValidationErrors = !validation.isValid;
  const shopCount = shopGroups.length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      {/* Scrim */}
      <div
        className="fixed inset-0 bg-surface-midnight/50 backdrop-blur-xs transition-opacity"
        onClick={closeDrawer}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-full max-w-md bg-surface-card border-l border-border-slate shadow-[var(--shadow-level-3)] flex flex-col h-full">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-slate flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-on-surface">
                Your Bag ({itemsCount})
              </h2>
              <p className="text-xs text-text-muted">
                {mode === "customer"
                  ? "Synced to your account"
                  : mode === "restricted"
                    ? "Customer accounts only"
                    : shopCount > 1
                      ? `${shopCount} merchants in bag`
                      : "Guest bag"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart drawer"
            className="p-2 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {isSyncing && (
            <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-primary">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span className="font-medium">
                Syncing saved guest items to your account...
              </span>
            </div>
          )}

          {syncError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2 text-xs text-amber-950"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold">Guest cart sync incomplete</p>
                  <p className="text-amber-900/85 leading-relaxed">
                    {syncError}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSyncing}
                onClick={() => void retryGuestSync()}
                className="h-7 px-3 text-xs border-amber-300 bg-white"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isSyncing ? "animate-spin" : ""}`}
                />
                <span>Retry Sync</span>
              </Button>
            </div>
          )}

          {cartError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 flex items-start justify-between gap-2 text-xs text-rose-900"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                <p className="leading-relaxed">{cartError}</p>
              </div>
              <button
                type="button"
                onClick={() => void refreshCart()}
                className="font-semibold text-status-danger hover:underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {hasValidationErrors && validation.issues.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 space-y-1.5 text-xs text-rose-900"
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-status-danger shrink-0" />
                <span>Resolve issues before checkout</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-rose-800">
                {validation.issues.map((issue, idx) => (
                  <li key={`${issue.code || "issue"}-${issue.itemId || idx}`}>
                    {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {mode === "restricted" ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-surface-container-low border border-border-slate text-text-muted flex items-center justify-center mb-4">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="font-display font-semibold text-base text-on-surface">
                Customer Account Required
              </h3>
              <p className="text-sm text-text-muted mt-1.5 max-w-xs">
                Shopping bags are restricted to customer sessions. Switch to a
                customer account to add items and preview checkout.
              </p>
              <Link
                href="/customer/login"
                onClick={closeDrawer}
                className="mt-5"
              >
                <Button variant="pill" size="sm">
                  Customer Sign In
                </Button>
              </Link>
            </div>
          ) : isLoading && items.length === 0 ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-14 rounded-xl bg-surface-container-low" />
              <div className="h-24 rounded-2xl bg-surface-container-low" />
              <div className="h-24 rounded-2xl bg-surface-container-low" />
            </div>
          ) : items.length === 0 ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-surface-container-low border border-border-slate text-text-muted flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h3 className="font-display font-semibold text-base text-on-surface">
                Your shopping bag is empty
              </h3>
              <p className="text-sm text-text-muted mt-1.5 max-w-xs">
                Explore curated items from verified merchants across Pakistan.
              </p>
              <Link href="/products" onClick={closeDrawer} className="mt-5">
                <Button variant="pill" size="sm">
                  Continue Shopping
                </Button>
              </Link>
            </div>
          ) : (
            <>
              {/* Multi-vendor shop groups */}
              <div className="space-y-4">
                {shopGroups.map((group) => (
                  <div
                    key={group.shopId}
                    className="rounded-2xl border border-border-slate bg-surface-card overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 bg-surface-page border-b border-border-slate flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ShopAvatar
                          src={group.shopLogo}
                          name={group.shopName}
                          size="xs"
                          className="rounded-full"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <Store className="w-3 h-3 text-primary shrink-0" />
                            <span className="font-semibold text-xs text-on-surface truncate">
                              {group.shopName}
                            </span>
                          </div>
                          {group.shopCity && (
                            <p className="text-[11px] text-text-muted flex items-center gap-1">
                              <MapPin className="w-2.5 h-2.5" />
                              <span className="truncate">{group.shopCity}</span>
                            </p>
                          )}
                        </div>
                      </div>
                      <Badge
                        variant="default"
                        size="sm"
                        className="tabular-nums shrink-0"
                      >
                        {formatPKR(group.subtotal)}
                      </Badge>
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
                            className={`p-3.5 flex gap-3 ${
                              hasItemIssue ? "bg-rose-50/40" : ""
                            }`}
                          >
                            <Link
                              href={`/products/${encodeURIComponent(item.productId)}`}
                              onClick={closeDrawer}
                              className="relative w-16 h-16 rounded-xl bg-surface-container-low border border-border-slate overflow-hidden shrink-0"
                            >
                              <SafeImage
                                src={item.productImage || undefined}
                                alt={item.productName}
                                fill
                                sizes="64px"
                              />
                            </Link>

                            <div className="flex-1 min-w-0 flex flex-col">
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/products/${encodeURIComponent(item.productId)}`}
                                  onClick={closeDrawer}
                                  className="font-semibold text-sm text-on-surface line-clamp-2 hover:text-primary transition-colors"
                                >
                                  {item.productName}
                                </Link>
                                <button
                                  type="button"
                                  disabled={updating}
                                  onClick={() => void removeFromCart(item.id)}
                                  aria-label={`Remove ${item.productName}`}
                                  className="p-1 rounded text-text-subtle hover:text-status-danger transition-colors shrink-0 cursor-pointer disabled:opacity-40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <p className="text-[11px] text-text-muted tabular-nums mt-0.5">
                                {item.effectivePrice !== null
                                  ? `${formatPKR(item.effectivePrice)} each`
                                  : "Price unavailable"}
                              </p>

                              {hasItemIssue && item.issues[0] && (
                                <p className="text-[11px] text-status-danger font-medium mt-1">
                                  {item.issues[0].message}
                                </p>
                              )}

                              <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                                <div className="inline-flex items-center rounded-lg border border-border-slate bg-surface-page">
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
                                    className="p-1.5 text-text-muted hover:text-on-surface cursor-pointer disabled:opacity-40"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="min-w-[1.75rem] text-center text-xs font-bold tabular-nums text-on-surface inline-flex items-center justify-center">
                                    {updating ? (
                                      <Loader2 className="w-3 h-3 animate-spin text-primary" />
                                    ) : (
                                      item.quantity
                                    )}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={
                                      updating ||
                                      atMaxStock ||
                                      !item.isAvailable
                                    }
                                    onClick={() =>
                                      void updateQuantity(
                                        item.id,
                                        item.quantity + 1,
                                      )
                                    }
                                    aria-label="Increase quantity"
                                    className="p-1.5 text-text-muted hover:text-on-surface cursor-pointer disabled:opacity-40"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <span className="text-sm font-bold text-on-surface tabular-nums">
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
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <Link
                  href="/products"
                  onClick={closeDrawer}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Continue Shopping
                </Link>
                <button
                  type="button"
                  disabled={isClearing}
                  onClick={() => void clearCart()}
                  className="text-xs font-semibold text-text-muted hover:text-status-danger transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isClearing ? "Clearing..." : "Clear bag"}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {mode !== "restricted" && items.length > 0 && (
          <div className="p-5 border-t border-border-slate bg-surface-page space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Items Subtotal</span>
                <span className="font-bold text-on-surface tabular-nums">
                  {formatPKR(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>Delivery & Platform Fees</span>
                <span className="font-medium text-on-surface-variant">
                  Calculated in Checkout Preview
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-surface-card border border-border-slate px-3 py-2 flex items-start gap-2 text-[11px] text-text-muted">
              <Info className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
              <span>
                Final prices, delivery charges, and platform fees are calculated
                strictly by the backend.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link href="/cart" onClick={closeDrawer}>
                <Button variant="outline" className="w-full rounded-full">
                  View Bag
                </Button>
              </Link>
              {hasValidationErrors || isSyncing ? (
                <Button
                  type="button"
                  variant="pill"
                  disabled
                  className="w-full"
                  title="Resolve cart issues before proceeding to checkout"
                >
                  <span>Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <Link href="/checkout" onClick={closeDrawer}>
                  <Button variant="pill" className="w-full">
                    <span>Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
