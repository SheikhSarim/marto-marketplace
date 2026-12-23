'use client';

import React from 'react';
import {
  Banknote,
  CreditCard,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react';
import { usePublicPaymentMethods } from '@/hooks/queries/useMarketplaceQueries';
import { PaymentMethodConfig } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface CheckoutPaymentMethodsProps {
  selectedMethod: string | null;
  onSelectMethod: (method: string) => void;
}

function getMethodCopy(item: PaymentMethodConfig): {
  title: string;
  description: string;
  icon: React.ReactNode;
} {
  if (item.method === 'COD') {
    return {
      title: 'Cash on Delivery (COD)',
      description: 'Pay in cash directly to the courier when your parcel arrives.',
      icon: <Banknote className="w-5 h-5" />,
    };
  }
  if (item.method === 'ONLINE') {
    return {
      title: 'Online Payment',
      description:
        item.mode === 'DEMO'
          ? 'Simulated online payment in demo mode. No real card or bank charge will occur.'
          : 'Pay securely online during checkout.',
      icon: <CreditCard className="w-5 h-5" />,
    };
  }
  return {
    title: item.method,
    description: item.mode ? `Available in ${item.mode} mode.` : 'Available at checkout.',
    icon: <CreditCard className="w-5 h-5" />,
  };
}

export function CheckoutPaymentMethods({
  selectedMethod,
  onSelectMethod,
}: CheckoutPaymentMethodsProps) {
  const {
    data: res,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePublicPaymentMethods();

  const methods = res?.data?.paymentMethods ?? [];
  const effectiveSelected =
    selectedMethod && methods.some((m) => m.method === selectedMethod)
      ? selectedMethod
      : methods[0]?.method ?? null;

  return (
    <section
      aria-label="Payment method"
      className="rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-1)] space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-on-surface">
            Payment Method
          </h2>
          <p className="text-xs text-text-muted mt-0.5">
            Select how you would like to pay for this order. Only currently enabled methods are shown.
          </p>
        </div>

        {error && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => refetch()}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse" aria-busy="true">
          <div className="h-20 rounded-xl bg-surface-container-low" />
          <div className="h-20 rounded-xl bg-surface-container-low" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-2.5 text-xs text-rose-900"
        >
          <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Unable to load available payment methods</p>
            <p className="text-rose-800/80">
              {error instanceof Error
                ? error.message
                : 'Please retry to check which payment methods are currently enabled.'}
            </p>
          </div>
        </div>
      ) : methods.length === 0 ? (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5 text-xs text-amber-950"
        >
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">
            No payment methods are currently enabled by the marketplace. Please check back shortly.
          </p>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Available payment methods" className="space-y-3">
          {methods.map((item) => {
            const copy = getMethodCopy(item);
            const isSelected = effectiveSelected === item.method;
            const isDemoOnline = item.method === 'ONLINE' && item.mode === 'DEMO';

            return (
              <button
                key={`${item.method}-${item.mode ?? 'LIVE'}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectMethod(item.method)}
                className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-4 ${
                  isSelected
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                    : 'border-border-slate bg-surface-page/50 hover:border-primary/40 hover:bg-surface-page'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-text-muted'
                    }`}
                  >
                    {copy.icon}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-on-surface">
                        {copy.title}
                      </span>
                      {isDemoOnline && (
                        <Badge variant="warning" size="sm" className="inline-flex items-center gap-1">
                          <FlaskConical className="w-3 h-3" />
                          <span>DEMO</span>
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-text-muted leading-relaxed">
                      {copy.description}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 mt-1">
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
    </section>
  );
}
