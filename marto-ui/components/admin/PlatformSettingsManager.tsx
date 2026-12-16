"use client";

import React, { useState } from "react";
import {
  Banknote,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Clock,
  ShieldCheck,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import {
  usePlatformSettings,
  useUpdatePlatformFee,
} from "@/hooks/queries/useMarketplaceQueries";
import { ApiError } from "@/lib/api/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDateTime, formatPKR } from "@/lib/format";
import Link from "next/link";

function validatePlatformFeeInput(rawValue: string): {
  valid: boolean;
  numericValue?: number;
  error?: string;
} {
  const trimmed = rawValue.trim();

  if (!trimmed) {
    return { valid: false, error: "Platform fee is required." };
  }

  if (trimmed.startsWith("-")) {
    return { valid: false, error: "Platform fee cannot be negative." };
  }

  if (trimmed.includes(".") || trimmed.includes(",")) {
    return {
      valid: false,
      error:
        "Decimals are not allowed. Enter a whole number in PKR (minimum 1).",
    };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      error: "Enter a valid positive whole number in PKR (minimum 1).",
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      valid: false,
      error: "Platform fee must be a positive integer of at least 1 PKR.",
    };
  }

  return { valid: true, numericValue: parsed };
}

function getFriendlyApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.statusCode === 401) {
      return "Unauthorized: Your Super Admin session has expired. Please sign in again to continue.";
    }
    if (err.statusCode === 403) {
      return "Forbidden: Super Admin permissions are required to view or modify platform settings.";
    }
    if (err.statusCode === 400) {
      return (
        err.message ||
        "Validation error: Platform fee must be a positive integer in PKR."
      );
    }
    if (err.statusCode === 0) {
      return (
        err.message || "Network error: Unable to reach the Marto API server."
      );
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}

export function PlatformSettingsManager() {
  const {
    data: settingsRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePlatformSettings();

  const updatePlatformFee = useUpdatePlatformFee();

  const [draftFee, setDraftFee] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<{
    fee: number;
    currency: string;
    updatedAt?: string;
    message: string;
  } | null>(null);

  const settings = settingsRes?.data;
  const currentFee = settings?.platformFee ?? 10;
  const currency = settings?.currency || "PKR";
  const inputValue = draftFee ?? String(currentFee);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setDraftFee(nextValue);
    setSubmitError(null);
    setSavedBanner(null);

    const check = validatePlatformFeeInput(nextValue);
    setValidationError(check.valid ? null : check.error || null);
  };

  const handleReset = () => {
    setDraftFee(null);
    setValidationError(null);
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSavedBanner(null);

    const check = validatePlatformFeeInput(inputValue);
    if (!check.valid || check.numericValue === undefined) {
      setValidationError(
        check.error || "Enter a valid positive integer in PKR.",
      );
      return;
    }

    try {
      const res = await updatePlatformFee.mutateAsync({
        platformFee: check.numericValue,
      });

      const updatedFee = res.data?.platformFee ?? check.numericValue;
      const updatedCurrency = res.data?.currency || currency;
      const updatedAt = res.data?.updatedAt;
      const formattedFee = `${updatedCurrency} ${updatedFee}`;
      const formattedTime = updatedAt ? formatDateTime(updatedAt) : null;

      setDraftFee(null);
      setValidationError(null);
      setSavedBanner({
        fee: updatedFee,
        currency: updatedCurrency,
        updatedAt,
        message: formattedTime
          ? `Platform fee updated to ${formattedFee} (Last updated: ${formattedTime}).`
          : `Platform fee updated to ${formattedFee}.`,
      });

      toast.success(
        formattedTime
          ? `Platform fee updated to ${formattedFee} · ${formattedTime}`
          : `Platform fee updated to ${formattedFee}`,
      );
    } catch (err) {
      const friendly = getFriendlyApiErrorMessage(
        err,
        "Failed to update platform fee.",
      );
      setSubmitError(friendly);
      toast.error(friendly);
    }
  };

  const liveValidation = validatePlatformFeeInput(inputValue);
  const isChanged =
    liveValidation.valid &&
    liveValidation.numericValue !== undefined &&
    liveValidation.numericValue !== currentFee;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Platform Settings
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            View and update the fixed marketplace platform fee charged per
            transaction in PKR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href="/admin/platform-fees"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface hover:bg-surface-page transition-colors"
          >
            <Receipt className="w-3.5 h-3.5 text-primary" />
            <span>Platform Fee Ledger</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching || updatePlatformFee.isPending}
            onClick={() => refetch()}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          aria-busy="true"
        >
          <div className="lg:col-span-5 rounded-2xl border border-border-slate bg-surface-card p-6 space-y-4 animate-pulse">
            <div className="h-4 w-36 bg-surface-container-low rounded" />
            <div className="h-10 w-32 bg-surface-container-low rounded" />
            <div className="space-y-3 pt-4 border-t border-border-slate">
              <div className="h-3.5 w-full bg-surface-container-low rounded" />
              <div className="h-3.5 w-4/5 bg-surface-container-low rounded" />
              <div className="h-3.5 w-3/5 bg-surface-container-low rounded" />
            </div>
          </div>
          <div className="lg:col-span-7 rounded-2xl border border-border-slate bg-surface-card p-6 space-y-4 animate-pulse">
            <div className="h-4 w-44 bg-surface-container-low rounded" />
            <div className="h-11 w-full bg-surface-container-low rounded-lg" />
            <div className="h-9 w-40 bg-surface-container-low rounded-full" />
          </div>
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load platform settings"
          message={getFriendlyApiErrorMessage(
            error,
            "Could not retrieve current platform settings from the Marto API.",
          )}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Current Fixed Platform Fee Summary */}
          <section
            aria-label="Current platform fee"
            className="lg:col-span-5 rounded-2xl border border-border-slate bg-surface-card p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-text-muted">
                  Current Fixed Platform Fee
                </p>
                <p className="font-display font-bold text-3xl text-on-surface tabular-nums">
                  {formatPKR(currentFee)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </div>

            <div className="border-t border-border-slate pt-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <span className="text-text-muted shrink-0">Fee Model</span>
                <span className="font-medium text-on-surface text-right">
                  Fixed {currency} per transaction (flat amount, not percentage)
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-text-muted shrink-0">Status</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 text-right">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Always active &amp; mandatory</span>
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-text-muted shrink-0">Currency</span>
                <span className="font-medium text-on-surface tabular-nums">
                  {currency}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3 pt-2 border-t border-border-slate">
                <span className="text-text-muted inline-flex items-center gap-1.5 shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Last Updated</span>
                </span>
                <span className="font-medium text-on-surface tabular-nums text-right">
                  {settings?.updatedAt
                    ? formatDateTime(settings.updatedAt)
                    : "—"}
                </span>
              </div>
            </div>
          </section>

          {/* Update Platform Fee Form */}
          <section
            aria-label="Update platform fee"
            className="lg:col-span-7 rounded-2xl border border-border-slate bg-surface-card p-6 space-y-5"
          >
            <div>
              <h2 className="font-display font-semibold text-lg text-on-surface">
                Update Platform Fee
              </h2>
              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                Set the mandatory fixed platform fee applied to each marketplace
                transaction. Enter a positive whole number in {currency}{" "}
                (minimum 1).
              </p>
            </div>

            {savedBanner && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-900"
              >
                <CheckCircle2 className="w-4 h-4 text-status-success shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold">{savedBanner.message}</p>
                  <p className="text-emerald-800/80 tabular-nums">
                    Current active rate: {formatPKR(savedBanner.fee)} per
                    transaction
                  </p>
                </div>
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-900"
              >
                <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                <p className="font-medium">{submitError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="platform-fee-input"
                  className="block text-xs font-semibold text-on-surface"
                >
                  Fixed Platform Fee ({currency})
                </label>

                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-xs font-semibold text-text-muted select-none pointer-events-none">
                    {currency}
                  </span>
                  <Input
                    id="platform-fee-input"
                    name="platformFee"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={inputValue}
                    onChange={handleInputChange}
                    disabled={updatePlatformFee.isPending}
                    aria-invalid={Boolean(validationError)}
                    aria-describedby="platform-fee-help"
                    className={`pl-12 h-11 text-sm font-medium tabular-nums ${
                      validationError
                        ? "border-status-danger focus-visible:border-status-danger"
                        : ""
                    }`}
                    placeholder="10"
                  />
                </div>

                {validationError ? (
                  <p
                    id="platform-fee-help"
                    className="text-xs font-medium text-status-danger"
                  >
                    {validationError}
                  </p>
                ) : (
                  <p
                    id="platform-fee-help"
                    className="text-xs text-text-muted tabular-nums"
                  >
                    {isChanged && liveValidation.numericValue !== undefined
                      ? `Pending update: ${formatPKR(currentFee)} → ${formatPKR(
                          liveValidation.numericValue,
                        )} per transaction`
                      : `Whole PKR integer only (no decimals, zero, or negative values). Default is PKR 10.`}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-border-slate">
                {draftFee !== null && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={updatePlatformFee.isPending}
                    onClick={handleReset}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </Button>
                )}

                <Button
                  type="submit"
                  variant="pill"
                  size="sm"
                  disabled={updatePlatformFee.isPending}
                >
                  {updatePlatformFee.isPending && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {updatePlatformFee.isPending
                      ? "Saving Fee..."
                      : "Save Platform Fee"}
                  </span>
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
