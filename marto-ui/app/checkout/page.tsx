"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ArrowLeft,
  MapPin,
  CreditCard,
  Truck,
  AlertTriangle,
  RefreshCw,
  Loader2,
  Store,
  CheckCircle2,
  Info,
  Receipt,
  FlaskConical,
  Phone,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CustomerAddressBook } from "@/components/account/CustomerAddressBook";
import { CheckoutPaymentMethods } from "@/components/checkout/CheckoutPaymentMethods";
import { FeatureUnavailable } from "@/components/ui/FeatureUnavailable";
import { ShopAvatar } from "@/components/ui/ShopMedia";
import { SafeImage } from "@/components/ui/SafeImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useCart } from "@/providers/CartContext";
import {
  useCheckoutPreview,
  useCustomerAddresses,
  useDefaultShippingCompany,
  usePublicPaymentMethods,
  usePublicShippingCompanies,
} from "@/hooks/queries/useMarketplaceQueries";
import {
  formatCheckoutError,
  FriendlyCheckoutError,
} from "@/services/checkout.service";
import { formatPKR } from "@/lib/format";
import {
  Address,
  CheckoutPreviewResponse,
  PublicShippingCompany,
} from "@/types";

const DEFAULT_PREPAID_COD_ERROR_MESSAGE =
  "Cash on Delivery is not available because your cart contains prepaid-only product(s). Please select Online Payment.";

function CheckoutWorkspace() {
  const {
    items,
    shopGroups,
    validation,
    itemsCount,
    subtotal,
    isLoading: isCartLoading,
    isSyncing,
    syncError,
    cartError,
    refreshCart,
    retryGuestSync,
  } = useCart();

  const { data: addressesData } = useCustomerAddresses(true);
  const {
    data: shippingCompaniesRes,
    isLoading: isCarriersLoading,
    isFetching: isCarriersFetching,
    error: carriersError,
    refetch: refetchCarriers,
  } = usePublicShippingCompanies(true);

  const listedCarriers = useMemo(
    () => shippingCompaniesRes?.data ?? [],
    [shippingCompaniesRes?.data],
  );

  // Fallback to /shipping-companies/default only if the public list is empty or fails
  const shouldFallbackToDefault =
    !isCarriersLoading &&
    (Boolean(carriersError) || listedCarriers.length === 0);
  const {
    data: defaultShippingRes,
    isLoading: isDefaultShippingLoading,
    isFetching: isDefaultShippingFetching,
    error: defaultShippingError,
    refetch: refetchDefaultShipping,
  } = useDefaultShippingCompany(shouldFallbackToDefault);

  const shippingOptions: PublicShippingCompany[] = useMemo(() => {
    if (listedCarriers.length > 0) return listedCarriers;
    const def = defaultShippingRes?.data;
    if (def?.id) {
      return [
        {
          id: def.id,
          companyName: def.companyName,
          logoUrl: def.logoUrl ?? null,
          sameCityCharge: Number(def.sameCityCharge ?? 0) || 0,
          nationwideCharge: Number(def.nationwideCharge ?? 0) || 0,
          isDefault: true,
        },
      ];
    }
    return [];
  }, [listedCarriers, defaultShippingRes?.data]);

  const { data: paymentMethodsRes, isLoading: isPaymentLoading } =
    usePublicPaymentMethods(true);

  const previewMutation = useCheckoutPreview();
  const mutatePreviewRef = useRef(previewMutation.mutateAsync);
  mutatePreviewRef.current = previewMutation.mutateAsync;

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );
  const [selectedShippingCompanyId, setSelectedShippingCompanyId] = useState<
    string | null
  >(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    string | null
  >(null);
  const [previewData, setPreviewData] =
    useState<CheckoutPreviewResponse | null>(null);
  const [previewError, setPreviewError] =
    useState<FriendlyCheckoutError | null>(null);
  // Fallback flag populated only when backend rejects COD for prepaid-only items
  const [backendPrepaidRestriction, setBackendPrepaidRestriction] = useState<{
    productIds: string[];
    message: string;
    cartSignature: string;
  } | null>(null);

  const lastRequestKeyRef = useRef<string | null>(null);
  const autoSwitchedSignatureRef = useRef<string | null>(null);

  const cartSignature = useMemo(
    () =>
      items
        .map((i) => `${i.id}:${i.quantity}:${i.effectivePrice ?? "null"}`)
        .sort()
        .join("|"),
    [items],
  );

  // Reset backend fallback restriction if cart contents change
  useEffect(() => {
    setBackendPrepaidRestriction((curr) =>
      curr && curr.cartSignature !== cartSignature ? null : curr,
    );
    if (
      autoSwitchedSignatureRef.current &&
      autoSwitchedSignatureRef.current !== cartSignature
    ) {
      autoSwitchedSignatureRef.current = null;
    }
  }, [cartSignature]);

  const cartHasPrepaidOnly = useMemo(
    () =>
      items.some((item) =>
        Boolean(
          item.product?.is_prepaid_only ||
          item.product?.prepaidFlag ||
          item.isPrepaidOnly,
        ),
      ),
    [items],
  );

  const activeBackendPrepaid =
    backendPrepaidRestriction &&
    backendPrepaidRestriction.cartSignature === cartSignature
      ? backendPrepaidRestriction
      : null;

  const hasPrepaidOnlyItems =
    cartHasPrepaidOnly || Boolean(activeBackendPrepaid);

  const prepaidOnlyProductNames = useMemo(() => {
    const backendIds = new Set(activeBackendPrepaid?.productIds ?? []);
    return items
      .filter(
        (item) =>
          Boolean(
            item.product?.is_prepaid_only ||
            item.product?.prepaidFlag ||
            item.isPrepaidOnly,
          ) || backendIds.has(item.productId),
      )
      .map((item) => item.productName)
      .filter(Boolean);
  }, [items, activeBackendPrepaid]);

  const addresses = addressesData?.addresses ?? [];
  const effectiveAddress: Address | null = useMemo(() => {
    if (selectedAddressId) {
      const found = addresses.find((a) => a.id === selectedAddressId);
      if (found) return found;
    }
    return addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
  }, [addresses, selectedAddressId]);

  const effectiveShippingCompany: PublicShippingCompany | null = useMemo(() => {
    if (selectedShippingCompanyId) {
      const found = shippingOptions.find(
        (c) => c.id === selectedShippingCompanyId,
      );
      if (found) return found;
    }
    return (
      shippingOptions.find((c) => c.isDefault) ?? shippingOptions[0] ?? null
    );
  }, [shippingOptions, selectedShippingCompanyId]);

  const availableMethods = paymentMethodsRes?.data?.paymentMethods ?? [];
  const onlineOption = useMemo(
    () => availableMethods.find((m) => m.method === "ONLINE") ?? null,
    [availableMethods],
  );
  const eligibleMethods = useMemo(
    () =>
      hasPrepaidOnlyItems
        ? availableMethods.filter((m) => m.method !== "COD")
        : availableMethods,
    [availableMethods, hasPrepaidOnlyItems],
  );

  const activePaymentOption = useMemo(() => {
    if (selectedPaymentMethod) {
      const found = eligibleMethods.find(
        (m) => m.method === selectedPaymentMethod,
      );
      if (found) return found;
    }
    return eligibleMethods[0] ?? null;
  }, [eligibleMethods, selectedPaymentMethod]);

  const noEligiblePaymentMethod =
    !isPaymentLoading &&
    (availableMethods.length === 0 || (hasPrepaidOnlyItems && !onlineOption));

  // Automatically switch from COD to ONLINE when prepaid-only items exist and ONLINE is enabled
  useEffect(() => {
    if (isPaymentLoading) return;
    if (!hasPrepaidOnlyItems || !onlineOption) return;
    if (selectedPaymentMethod === "COD" || selectedPaymentMethod === null) {
      autoSwitchedSignatureRef.current = cartSignature;
      setSelectedPaymentMethod("ONLINE");
    }
  }, [
    isPaymentLoading,
    hasPrepaidOnlyItems,
    onlineOption,
    selectedPaymentMethod,
    cartSignature,
  ]);

  const handleSelectPaymentMethod = (method: string) => {
    if (hasPrepaidOnlyItems && method === "COD") return;
    setSelectedPaymentMethod(method);
  };

  const hasValidationErrors = !validation.isValid;

  const previewReady = Boolean(
    items.length > 0 &&
    !hasValidationErrors &&
    !isSyncing &&
    !isCartLoading &&
    !isPaymentLoading &&
    effectiveAddress?.id &&
    effectiveShippingCompany?.id &&
    activePaymentOption?.method,
  );

  const currentRequestKey = previewReady
    ? `${effectiveAddress!.id}::${effectiveShippingCompany!.id}::${activePaymentOption!.method}::${cartSignature}`
    : null;

  const runPreview = async (
    addressId: string,
    shippingCompanyId: string,
    paymentMethod: string,
    requestKey: string,
    signatureAtRequest: string,
    canAutoSwitchToOnline: boolean,
  ) => {
    lastRequestKeyRef.current = requestKey;
    setPreviewError(null);
    try {
      const res = await mutatePreviewRef.current({
        addressId,
        shippingCompanyId,
        paymentMethod,
      });
      if (lastRequestKeyRef.current !== requestKey) return;
      setPreviewData(res.data);
      setPreviewError(null);
    } catch (err) {
      if (lastRequestKeyRef.current !== requestKey) return;
      const formatted = formatCheckoutError(err);

      if (formatted.isPrepaidCodRestriction) {
        setPreviewData(null);
        setBackendPrepaidRestriction({
          productIds: formatted.prepaidProductIds,
          message: formatted.message || DEFAULT_PREPAID_COD_ERROR_MESSAGE,
          cartSignature: signatureAtRequest,
        });

        // Auto-switch to ONLINE once per cart signature without showing the red COD error banner
        if (
          paymentMethod === "COD" &&
          canAutoSwitchToOnline &&
          autoSwitchedSignatureRef.current !== signatureAtRequest
        ) {
          autoSwitchedSignatureRef.current = signatureAtRequest;
          setPreviewError(null);
          setSelectedPaymentMethod("ONLINE");
          return;
        }

        // Fallback: ONLINE unavailable or auto-switch already attempted
        setPreviewError(formatted);
        return;
      }

      setPreviewData(null);
      setPreviewError(formatted);
    }
  };

  useEffect(() => {
    if (!previewReady || !currentRequestKey) {
      setPreviewData(null);
      if (hasPrepaidOnlyItems && !isPaymentLoading && !onlineOption) {
        setPreviewError({
          title: "Payment Method Unavailable",
          message:
            activeBackendPrepaid?.message || DEFAULT_PREPAID_COD_ERROR_MESSAGE,
          isAuthExpired: false,
          isEmptyCart: false,
          isPrepaidCodRestriction: true,
          prepaidProductIds: activeBackendPrepaid?.productIds ?? [],
        });
      } else {
        setPreviewError(null);
      }
      lastRequestKeyRef.current = null;
      return;
    }
    if (lastRequestKeyRef.current === currentRequestKey) return;

    void runPreview(
      effectiveAddress!.id,
      effectiveShippingCompany!.id,
      activePaymentOption!.method,
      currentRequestKey,
      cartSignature,
      Boolean(onlineOption),
    );
  }, [
    previewReady,
    currentRequestKey,
    effectiveAddress,
    effectiveShippingCompany,
    activePaymentOption,
    cartSignature,
    onlineOption,
    hasPrepaidOnlyItems,
    isPaymentLoading,
    activeBackendPrepaid,
  ]);

  const handleManualRefreshPreview = () => {
    if (!previewReady || !currentRequestKey) return;
    void runPreview(
      effectiveAddress!.id,
      effectiveShippingCompany!.id,
      activePaymentOption!.method,
      currentRequestKey,
      cartSignature,
      Boolean(onlineOption),
    );
  };

  const handleRetryShipping = () => {
    void refetchCarriers();
    if (shouldFallbackToDefault) {
      void refetchDefaultShipping();
    }
  };

  const isShippingLoading =
    isCarriersLoading || (shouldFallbackToDefault && isDefaultShippingLoading);
  const isShippingFetching =
    isCarriersFetching ||
    (shouldFallbackToDefault && isDefaultShippingFetching);
  const shippingError =
    shippingOptions.length === 0 ? carriersError || defaultShippingError : null;

  const missingRequirements: string[] = [];
  if (!effectiveAddress?.id) missingRequirements.push("a delivery address");
  if (!effectiveShippingCompany?.id)
    missingRequirements.push("a shipping company");
  if (!activePaymentOption?.method)
    missingRequirements.push("an enabled payment method");

  const isPreviewLoading = previewMutation.isPending;

  return (
    <div className="marto-container py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-primary mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Bag</span>
          </Link>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
            Checkout Preview
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Select your delivery address, courier, and payment method for an
            authoritative backend breakdown.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Customer Verified</span>
        </span>
      </div>

      {/* Sync in progress */}
      {isSyncing && (
        <div className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 flex items-center gap-3 text-sm text-primary">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span className="font-medium">
            Syncing your saved guest bag items before calculating checkout
            totals...
          </span>
        </div>
      )}

      {/* Sync failure retry */}
      {syncError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Some guest items have not synced yet
              </p>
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

      {/* Cart API error */}
      {cartError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to load cart items</p>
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

      {isCartLoading && items.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
          <div className="lg:col-span-7 space-y-4">
            <div className="h-56 rounded-2xl bg-surface-container-low border border-border-slate" />
            <div className="h-40 rounded-2xl bg-surface-container-low border border-border-slate" />
          </div>
          <div className="lg:col-span-5 h-96 rounded-2xl bg-surface-container-low border border-border-slate" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No items in your bag"
          description="Add items from any verified storefront before previewing checkout."
          action={
            <Link href="/products">
              <Button variant="pill" size="sm">
                Explore Catalog
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Address, Shipping Carrier Selection, Payment */}
          <div className="lg:col-span-7 space-y-6">
            {hasValidationErrors && validation.issues.length > 0 && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 space-y-2.5 text-rose-900"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h2 className="font-semibold text-sm">
                      Cart issues prevent checkout preview
                    </h2>
                    <ul className="list-disc pl-4 text-xs text-rose-800 space-y-1">
                      {validation.issues.map((issue, idx) => (
                        <li
                          key={`${issue.code || "issue"}-${issue.itemId || idx}`}
                        >
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/cart"
                      className="inline-block text-xs font-semibold text-status-danger underline pt-1"
                    >
                      Return to bag to fix items
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* 1. Delivery Address */}
            <div className="rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-1)]">
              <CustomerAddressBook
                selectable
                selectedAddressId={effectiveAddress?.id || null}
                onSelectAddress={(addr) => setSelectedAddressId(addr.id)}
              />
            </div>

            {/* 2. Public Shipping Company Selection (GET /api/v1/shipping-companies) */}
            <section
              aria-label="Shipping carrier"
              className="rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-1)] space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-on-surface">
                    Shipping Carrier
                  </h2>
                  <p className="text-xs text-text-muted mt-0.5">
                    Choose an enabled courier. Exact per-shop delivery fees are
                    computed by the backend preview.
                  </p>
                </div>
                {shippingError && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isShippingFetching}
                    onClick={handleRetryShipping}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isShippingFetching ? "animate-spin" : ""}`}
                    />
                    <span>Retry</span>
                  </Button>
                )}
              </div>

              {isShippingLoading ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-20 rounded-xl bg-surface-container-low" />
                  <div className="h-20 rounded-xl bg-surface-container-low" />
                </div>
              ) : shippingOptions.length === 0 ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-2.5 text-xs text-rose-900"
                >
                  <AlertTriangle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      No shipping carriers available
                    </p>
                    <p className="text-rose-800/85">
                      {shippingError instanceof Error
                        ? shippingError.message
                        : "No enabled shipping companies are currently available for checkout preview."}
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Available shipping companies"
                  className="space-y-3"
                >
                  {shippingOptions.map((carrier) => {
                    const isSelected =
                      effectiveShippingCompany?.id === carrier.id;
                    return (
                      <button
                        key={carrier.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSelectedShippingCompanyId(carrier.id)}
                        className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer flex items-center justify-between gap-4 ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                            : "border-border-slate bg-surface-page/50 hover:border-primary/40 hover:bg-surface-page"
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="relative w-12 h-12 rounded-xl border border-border-slate bg-white overflow-hidden shrink-0 flex items-center justify-center">
                            {carrier.logoUrl ? (
                              <SafeImage
                                src={carrier.logoUrl}
                                alt={carrier.companyName}
                                fill
                                sizes="48px"
                                className="object-contain p-1"
                              />
                            ) : (
                              <Truck className="w-5 h-5 text-primary" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display font-semibold text-sm text-on-surface truncate">
                                {carrier.companyName}
                              </span>
                              {carrier.isDefault && (
                                <Badge variant="success" size="sm">
                                  Default
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted tabular-nums">
                              <span>
                                Same-city:{" "}
                                <strong className="text-on-surface">
                                  {formatPKR(carrier.sameCityCharge)}
                                </strong>
                              </span>
                              <span>
                                Nationwide:{" "}
                                <strong className="text-on-surface">
                                  {formatPKR(carrier.nationwideCharge)}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <CheckCircle2 className="w-5 h-5 text-primary" />
                          ) : (
                            <span className="block w-5 h-5 rounded-full border-2 border-slate-300" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {shouldFallbackToDefault && shippingOptions.length > 0 && (
                <div className="flex items-start gap-2 text-[11px] text-text-muted">
                  <Info className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                  <span>
                    Showing the platform&apos;s default courier because the full
                    carrier list could not be retrieved.
                  </span>
                </div>
              )}
            </section>

            {/* 3. Enabled Payment Methods (with prepaid-only COD restriction) */}
            <CheckoutPaymentMethods
              selectedMethod={activePaymentOption?.method ?? null}
              onSelectMethod={handleSelectPaymentMethod}
              hasPrepaidOnlyItems={hasPrepaidOnlyItems}
              prepaidOnlyProductNames={prepaidOnlyProductNames}
            />

            {/* Preview-only notice */}
            <FeatureUnavailable
              compact
              title="Order Submission Not Yet Published"
              description="This screen provides an authoritative Checkout Preview only. Order creation and payment capture remain disabled until the backend publishes the Orders API."
              endpointHint="POST /api/v1/orders"
            />
          </div>

          {/* Right Column: Authoritative Checkout Preview Breakdown */}
          <aside className="lg:col-span-5 rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-1)] space-y-5 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-primary" />
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Order Preview ({itemsCount})
                </h2>
              </div>
              {previewReady && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPreviewLoading}
                  onClick={handleManualRefreshPreview}
                  className="h-8 px-2.5 text-xs"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isPreviewLoading ? "animate-spin" : ""}`}
                  />
                  <span>Refresh</span>
                </Button>
              )}
            </div>

            {/* Backend validation banner */}
            {previewData && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
                  <span className="font-semibold truncate">
                    {previewData.message}
                  </span>
                </div>
                {!previewData.orderCreated && (
                  <Badge
                    variant="outline"
                    size="sm"
                    className="bg-white shrink-0"
                  >
                    Preview Only
                  </Badge>
                )}
              </div>
            )}

            {/* Verified Selection Summary (uses exact backend preview response when available) */}
            <div className="space-y-2">
              {previewData?.deliveryAddress ? (
                <div className="rounded-xl border border-border-slate bg-surface-page p-3 flex items-start gap-2.5 text-xs">
                  <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-on-surface">
                      {previewData.deliveryAddress.fullName}
                    </p>
                    <p className="text-text-muted">
                      {previewData.deliveryAddress.addressLine},{" "}
                      {previewData.deliveryAddress.city}
                      {previewData.deliveryAddress.postalCode
                        ? ` (${previewData.deliveryAddress.postalCode})`
                        : ""}
                    </p>
                    {previewData.deliveryAddress.phone && (
                      <p className="text-text-subtle flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        <span>{previewData.deliveryAddress.phone}</span>
                      </p>
                    )}
                  </div>
                </div>
              ) : effectiveAddress ? (
                <div className="rounded-xl border border-border-slate bg-surface-page p-3 flex items-start gap-2.5 text-xs">
                  <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold text-on-surface">
                      {effectiveAddress.full_name}
                    </p>
                    <p className="text-text-muted truncate">
                      {effectiveAddress.address_line}, {effectiveAddress.city}
                      {effectiveAddress.postal_code
                        ? ` (${effectiveAddress.postal_code})`
                        : ""}
                    </p>
                  </div>
                </div>
              ) : null}

              {previewData?.payment ? (
                <div className="rounded-xl border border-border-slate bg-surface-page p-3 flex items-start justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CreditCard className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-on-surface">
                        {previewData.payment.method === "COD"
                          ? "Cash on Delivery (COD)"
                          : previewData.payment.method === "ONLINE"
                            ? "Online Payment"
                            : previewData.payment.method}
                      </p>
                      <p className="text-text-muted">
                        Status: {previewData.payment.status}
                        {previewData.payment.mode === "DEMO"
                          ? " · Demo simulation active"
                          : ""}
                      </p>
                    </div>
                  </div>
                  {previewData.payment.mode === "DEMO" && (
                    <Badge
                      variant="warning"
                      size="sm"
                      className="inline-flex items-center gap-1 shrink-0"
                    >
                      <FlaskConical className="w-3 h-3" />
                      <span>DEMO</span>
                    </Badge>
                  )}
                </div>
              ) : activePaymentOption ? (
                <div className="rounded-xl border border-border-slate bg-surface-page p-3 flex items-start gap-2.5 text-xs">
                  <CreditCard className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold text-on-surface">
                      Payment:{" "}
                      {activePaymentOption.method === "COD"
                        ? "Cash on Delivery (COD)"
                        : activePaymentOption.method === "ONLINE"
                          ? activePaymentOption.mode === "DEMO"
                            ? "Online Payment (DEMO)"
                            : "Online Payment"
                          : activePaymentOption.method}
                    </p>
                    <p className="text-text-muted">
                      {activePaymentOption.method === "ONLINE" &&
                      activePaymentOption.mode === "DEMO"
                        ? "Demo mode active — no real charge will occur."
                        : "Enabled for checkout preview."}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Items Grouped by Shop (preferring backend preview items & per-shop shipping) */}
            <div className="space-y-3">
              {previewData && previewData.items.length > 0
                ? (() => {
                    const previewGroups = new Map<
                      string,
                      {
                        shopId: string;
                        shopName: string;
                        originCity?: string;
                        deliveryFee?: number;
                        items: typeof previewData.items;
                      }
                    >();
                    for (const item of previewData.items) {
                      const ship = previewData.shipping?.shops.find(
                        (s) => s.shopId === item.shopId,
                      );
                      const existing = previewGroups.get(item.shopId);
                      if (existing) {
                        existing.items.push(item);
                      } else {
                        previewGroups.set(item.shopId, {
                          shopId: item.shopId,
                          shopName: item.shopName,
                          originCity: ship?.originCity,
                          deliveryFee: ship?.deliveryFee,
                          items: [item],
                        });
                      }
                    }
                    return Array.from(previewGroups.values()).map((group) => (
                      <div
                        key={group.shopId}
                        className="rounded-xl border border-border-slate bg-surface-page/50 overflow-hidden"
                      >
                        <div className="px-3.5 py-2 bg-surface-page border-b border-border-slate flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ShopAvatar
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
                              {group.originCity && (
                                <p className="text-[10px] text-text-muted">
                                  Dispatches from {group.originCity}
                                </p>
                              )}
                            </div>
                          </div>
                          {typeof group.deliveryFee === "number" && (
                            <span className="text-[11px] font-semibold text-on-surface tabular-nums shrink-0">
                              Ship: {formatPKR(group.deliveryFee)}
                            </span>
                          )}
                        </div>

                        <div className="divide-y divide-border-slate/70 px-3.5 text-xs">
                          {group.items.map((item) => (
                            <div
                              key={item.cartItemId || item.productId}
                              className="py-2 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-on-surface-variant truncate">
                                  {item.quantity} × {item.productName}
                                </p>
                                <p className="text-[10px] text-text-subtle tabular-nums">
                                  {formatPKR(item.unitPrice)} each
                                </p>
                              </div>
                              <span className="font-semibold text-on-surface tabular-nums shrink-0">
                                {formatPKR(item.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()
                : shopGroups.map((group) => (
                    <div
                      key={group.shopId}
                      className="rounded-xl border border-border-slate bg-surface-page/50 overflow-hidden"
                    >
                      <div className="px-3.5 py-2 bg-surface-page border-b border-border-slate flex items-center gap-2">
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
                            <p className="text-[10px] text-text-muted">
                              From {group.shopCity}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="divide-y divide-border-slate/70 px-3.5 text-xs">
                        {group.items.map((item) => (
                          <div
                            key={item.id}
                            className="py-2 flex items-center justify-between gap-3"
                          >
                            <span className="text-on-surface-variant truncate">
                              {item.quantity} × {item.productName}
                            </span>
                            <span className="font-semibold text-on-surface tabular-nums shrink-0">
                              {item.lineTotal !== null
                                ? formatPKR(item.lineTotal)
                                : "—"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
            </div>

            {/* Shipping carrier summary returned by backend */}
            {previewData?.shipping && (
              <div className="rounded-xl border border-border-slate bg-surface-page p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-on-surface flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-primary" />
                    <span>{previewData.shipping.companyName}</span>
                  </span>
                  <span className="font-bold text-on-surface tabular-nums">
                    {formatPKR(previewData.shipping.totalDeliveryFee)}
                  </span>
                </div>
                {previewData.shipping.shops.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-border-slate/70">
                    {previewData.shipping.shops.map((shopShip) => (
                      <div
                        key={shopShip.shopId || shopShip.shopName}
                        className="flex items-center justify-between gap-2 text-text-muted"
                      >
                        <span className="truncate">
                          {shopShip.shopName}
                          {shopShip.originCity
                            ? ` · From ${shopShip.originCity}`
                            : ""}
                        </span>
                        <span className="font-semibold text-on-surface tabular-nums shrink-0">
                          {formatPKR(shopShip.deliveryFee)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Preview Error State (only shown when Online is unavailable, fallback fails, or non-COD error occurs) */}
            {previewError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50/85 p-4 space-y-2 text-xs text-rose-900"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">{previewError.title}</p>
                    <p className="text-rose-800 leading-relaxed">
                      {previewError.message}
                    </p>
                    {previewError.isPrepaidCodRestriction &&
                      noEligiblePaymentMethod && (
                        <p className="text-rose-800/90 leading-relaxed pt-0.5">
                          Online Payment is currently disabled by the
                          marketplace, so no eligible payment method remains for
                          this cart.
                        </p>
                      )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {previewError.isAuthExpired ? (
                    <Link href="/customer/login?from=/checkout">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs bg-white"
                      >
                        Sign In Again
                      </Button>
                    </Link>
                  ) : previewError.isEmptyCart ? (
                    <Link href="/products">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs bg-white"
                      >
                        Browse Products
                      </Button>
                    </Link>
                  ) : previewError.isPrepaidCodRestriction &&
                    noEligiblePaymentMethod ? (
                    <Link href="/cart">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs bg-white"
                      >
                        Manage Bag Items
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPreviewLoading}
                      onClick={handleManualRefreshPreview}
                      className="h-7 text-xs bg-white"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry Preview</span>
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Totals Breakdown */}
            <div className="border-t border-border-slate pt-4 space-y-2.5 text-sm">
              {isPreviewLoading ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-4 w-full rounded bg-surface-container-low" />
                  <div className="h-4 w-full rounded bg-surface-container-low" />
                  <div className="h-4 w-2/3 rounded bg-surface-container-low" />
                  <div className="h-6 w-full rounded bg-surface-container mt-2" />
                </div>
              ) : previewData ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Items Subtotal</span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatPKR(previewData.summary.subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Delivery Fee</span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatPKR(previewData.summary.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Platform Fee</span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatPKR(previewData.summary.platformFee)}
                    </span>
                  </div>
                  <div className="border-t border-border-slate pt-3 flex items-center justify-between">
                    <span className="font-display font-bold text-base text-on-surface">
                      Estimated Total ({previewData.currency})
                    </span>
                    <span className="font-display font-bold text-xl text-primary tabular-nums">
                      {formatPKR(previewData.summary.total)}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">
                      Items Subtotal (Bag)
                    </span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatPKR(subtotal)}
                    </span>
                  </div>
                  {!hasValidationErrors &&
                    !noEligiblePaymentMethod &&
                    missingRequirements.length > 0 &&
                    !isPaymentLoading && (
                      <p className="text-xs text-text-muted leading-relaxed">
                        Select {missingRequirements.join(", ")} to calculate
                        authoritative delivery and platform fees.
                      </p>
                    )}
                </>
              )}
            </div>

            <Button
              type="button"
              disabled
              title="Order creation is disabled until POST /api/v1/orders is published by the backend"
              className="w-full rounded-full"
            >
              {noEligiblePaymentMethod
                ? "Unavailable — No Eligible Payment Method"
                : "Preview Only — Order API Pending"}
            </Button>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function ProtectedCheckoutPage() {
  return (
    <RoleGuard allowedRoles={["CUSTOMER"]} loginPath="/customer/login">
      <StorefrontShell>
        <CheckoutWorkspace />
      </StorefrontShell>
    </RoleGuard>
  );
}
