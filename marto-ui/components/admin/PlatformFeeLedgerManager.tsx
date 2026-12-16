'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Receipt,
  Eye,
  X,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  RotateCcw,
  Building2,
  Calendar,
  Sliders,
  Mail,
  Phone,
  MapPin,
  Hash,
} from 'lucide-react';
import {
  usePlatformFees,
  usePlatformFeeDetail,
  useAdminSellers,
} from '@/hooks/queries/useMarketplaceQueries';
import { ApiError } from '@/lib/api/errors';
import {
  PlatformFeeQueryParams,
  PlatformFeeStatus,
  PlatformFeeTransaction,
} from '@/types';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateTime, formatPKR } from '@/lib/format';

const FEE_STATUS_OPTIONS: Array<{ value: PlatformFeeStatus | ''; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'COLLECTED', label: 'Collected' },
  { value: 'SETTLED', label: 'Settled' },
  { value: 'WAIVED', label: 'Waived' },
];

const LIMIT_OPTIONS = [10, 25, 50, 100];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getDetailErrorMessage(err: unknown): { title: string; message: string } {
  if (err instanceof ApiError) {
    if (err.statusCode === 400) {
      return {
        title: 'Invalid transaction ID',
        message:
          err.message || 'The requested platform fee transaction ID is not a valid UUID.',
      };
    }
    if (err.statusCode === 404) {
      return {
        title: 'Platform fee transaction not found',
        message:
          err.message ||
          'No platform fee ledger record matches the requested transaction ID.',
      };
    }
    if (err.statusCode === 401) {
      return {
        title: 'Session expired',
        message: 'Your Super Admin session has expired. Please sign in again.',
      };
    }
    if (err.statusCode === 403) {
      return {
        title: 'Access forbidden',
        message: 'Super Admin access is required to inspect platform fee records.',
      };
    }
    return {
      title: 'Failed to load transaction details',
      message: err.message || 'Unable to retrieve platform fee transaction details.',
    };
  }
  return {
    title: 'Failed to load transaction details',
    message:
      err instanceof Error
        ? err.message
        : 'Unable to retrieve platform fee transaction details.',
  };
}

export function PlatformFeeLedgerManager() {
  const [statusFilter, setStatusFilter] = useState<PlatformFeeStatus | ''>('');
  const [sellerIdInput, setSellerIdInput] = useState('');
  const [debouncedSellerId, setDebouncedSellerId] = useState('');
  const [startDateInput, setStartDateInput] = useState('');
  const [endDateInput, setEndDateInput] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [detailSeed, setDetailSeed] = useState<PlatformFeeTransaction | null>(null);

  // Debounce Seller UUID filter input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSellerId(sellerIdInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [sellerIdInput]);

  // Escape closes read-only detail drawer
  useEffect(() => {
    if (!detailSeed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailSeed(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailSeed]);

  const isSellerIdInvalid =
    debouncedSellerId !== '' && !UUID_REGEX.test(debouncedSellerId);

  const isDateRangeInvalid = Boolean(
    startDateInput && endDateInput && startDateInput > endDateInput
  );

  const startDateIso = startDateInput ? `${startDateInput}T00:00:00.000Z` : undefined;
  const endDateIso = endDateInput ? `${endDateInput}T23:59:59.999Z` : undefined;

  const queryParams: PlatformFeeQueryParams = useMemo(
    () => ({
      page,
      limit,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(!isSellerIdInvalid && debouncedSellerId
        ? { sellerId: debouncedSellerId }
        : {}),
      ...(!isDateRangeInvalid && startDateIso ? { startDate: startDateIso } : {}),
      ...(!isDateRangeInvalid && endDateIso ? { endDate: endDateIso } : {}),
    }),
    [
      page,
      limit,
      statusFilter,
      isSellerIdInvalid,
      debouncedSellerId,
      isDateRangeInvalid,
      startDateIso,
      endDateIso,
    ]
  );

  const {
    data: feesRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePlatformFees(queryParams, !isDateRangeInvalid && !isSellerIdInvalid);

  const { data: sellersRes } = useAdminSellers({
    page: 1,
    limit: 100,
    sortBy: 'seller.business_name',
    sortOrder: 'ASC',
  });

  const {
    data: detailRes,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = usePlatformFeeDetail(detailSeed?.id, Boolean(detailSeed?.id));

  const transactions = feesRes?.data || [];
  const meta = feesRes?.meta;
  const sellersList = sellersRes?.data || [];
  const activeDetail = detailRes?.data || detailSeed;

  const hasActiveFilters = Boolean(
    statusFilter || sellerIdInput.trim() || startDateInput || endDateInput
  );

  const resetFilters = () => {
    setStatusFilter('');
    setSellerIdInput('');
    setDebouncedSellerId('');
    setStartDateInput('');
    setEndDateInput('');
    setPage(1);
  };

  const columns: DataTableColumn<PlatformFeeTransaction>[] = [
    {
      key: 'reference',
      header: 'Transaction Reference',
      render: (row) => (
        <div className="min-w-[180px] space-y-0.5">
          <p className="font-mono text-xs font-semibold text-on-surface break-all">
            {row.reference || row.id}
          </p>
          {(row.orderNumber || row.orderId) && (
            <p className="text-[11px] text-text-muted font-mono truncate max-w-[220px]">
              Order: {row.orderNumber || row.orderId}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'seller',
      header: 'Seller',
      render: (row) => {
        const displayName =
          row.seller?.businessName ||
          row.seller?.business_name ||
          row.seller?.name ||
          row.seller?.user?.name;
        const email =
          row.seller?.businessEmail ||
          row.seller?.business_email ||
          row.seller?.user?.email;

        return (
          <div className="min-w-[170px] space-y-0.5">
            <p className="text-sm font-medium text-on-surface truncate max-w-[210px]">
              {displayName || (row.sellerId ? `Seller ${row.sellerId.slice(0, 8)}…` : '—')}
            </p>
            {(email || row.seller?.city) && (
              <p className="text-xs text-text-muted truncate max-w-[210px]">
                {[email, row.seller?.city].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'amount',
      header: 'Fee Amount',
      render: (row) => (
        <span className="font-semibold text-sm text-on-surface tabular-nums whitespace-nowrap">
          {formatPKR(row.amount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'timestamps',
      header: 'Timestamps',
      render: (row) => (
        <div className="min-w-[165px] space-y-0.5 text-xs tabular-nums">
          <p className="text-on-surface">
            Created: {row.created_at ? formatDateTime(row.created_at) : '—'}
          </p>
          <p className="text-[11px] text-text-muted">
            Updated: {row.updated_at ? formatDateTime(row.updated_at) : '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (row) => (
        <div className="inline-flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDetailSeed(row)}
            aria-label={`View details for fee ${row.reference || row.id}`}
          >
            <Eye className="w-4 h-4" />
            <span>View Details</span>
          </Button>
        </div>
      ),
    },
  ];

  const totalCount = meta?.total ?? transactions.length;
  const detailErrInfo = detailError ? getDetailErrorMessage(detailError) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Platform Fee Ledger
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Read-only ledger of fixed PKR marketplace fee transactions across seller orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-text-muted tabular-nums px-2">
            {totalCount} {totalCount === 1 ? 'entry' : 'entries'}
          </span>
          {hasActiveFilters && (
            <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </Button>
          )}
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface hover:bg-surface-page transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-primary" />
            <span>Configure Fee</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching || isDateRangeInvalid || isSellerIdInvalid}
            onClick={() => refetch()}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-border-slate bg-surface-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            <span>Filter Ledger Transactions</span>
          </div>
          <span className="text-[11px] text-text-muted">Read-only financial audit view</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Status */}
          <div className="space-y-1">
            <label
              htmlFor="ledger-status-filter"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Status
            </label>
            <select
              id="ledger-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as PlatformFeeStatus | '');
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface focus:outline-none focus:border-primary-container"
            >
              {FEE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'ALL'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Seller UUID Filter */}
          <div className="space-y-1">
            <label
              htmlFor="ledger-seller-id"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Seller UUID
            </label>
            <Input
              id="ledger-seller-id"
              list="ledger-seller-datalist"
              value={sellerIdInput}
              onChange={(e) => setSellerIdInput(e.target.value)}
              placeholder="Paste or choose seller UUID"
              className={`h-10 text-xs font-mono ${
                isSellerIdInvalid ? 'border-status-danger' : ''
              }`}
            />
            {sellersList.length > 0 && (
              <datalist id="ledger-seller-datalist">
                {sellersList.map((s) => (
                  <option
                    key={s.id}
                    value={s.id}
                    label={`${s.businessName || s.sellerName} (${s.email})`}
                  />
                ))}
              </datalist>
            )}
          </div>

          {/* Start Date */}
          <div className="space-y-1">
            <label
              htmlFor="ledger-start-date"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Start Date
            </label>
            <Input
              id="ledger-start-date"
              type="date"
              value={startDateInput}
              onChange={(e) => {
                setStartDateInput(e.target.value);
                setPage(1);
              }}
              className={`h-10 text-xs tabular-nums ${
                isDateRangeInvalid ? 'border-status-danger' : ''
              }`}
            />
          </div>

          {/* End Date */}
          <div className="space-y-1">
            <label
              htmlFor="ledger-end-date"
              className="text-[11px] font-semibold text-text-muted block"
            >
              End Date
            </label>
            <Input
              id="ledger-end-date"
              type="date"
              value={endDateInput}
              onChange={(e) => {
                setEndDateInput(e.target.value);
                setPage(1);
              }}
              className={`h-10 text-xs tabular-nums ${
                isDateRangeInvalid ? 'border-status-danger' : ''
              }`}
            />
          </div>

          {/* Page Size */}
          <div className="space-y-1">
            <label
              htmlFor="ledger-limit-select"
              className="text-[11px] font-semibold text-text-muted block"
            >
              Rows per Page
            </label>
            <select
              id="ledger-limit-select"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value) || 10);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs font-medium text-on-surface tabular-nums focus:outline-none focus:border-primary-container"
            >
              {LIMIT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} rows
                </option>
              ))}
            </select>
          </div>
        </div>

        {(isDateRangeInvalid || isSellerIdInvalid) && (
          <div className="space-y-1">
            {isDateRangeInvalid && (
              <p className="text-xs font-medium text-status-danger">
                Start date cannot be later than end date. Adjust the date range to run this query.
              </p>
            )}
            {isSellerIdInvalid && (
              <p className="text-xs font-medium text-status-danger">
                Enter a valid Seller UUID (e.g. 550e8400-e29b-41d4-a716-446655440000).
              </p>
            )}
          </div>
        )}
      </div>

      {/* Ledger Data Table / Empty State */}
      {!isLoading && !error && transactions.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-5 h-5" />}
          title={
            hasActiveFilters
              ? 'No fee transactions match your filters'
              : 'No platform fee transactions yet'
          }
          description={
            hasActiveFilters
              ? 'No ledger records matched your selected status, seller UUID, or date range.'
              : 'Platform fee entries for marketplace orders will appear here automatically once recorded.'
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <DataTable
          data={transactions}
          columns={columns}
          keyExtractor={(row) => row.id}
          isLoading={isLoading}
          isFetching={isFetching}
          error={
            error instanceof Error
              ? error.message
              : error
              ? 'Failed to load platform fee transactions.'
              : null
          }
          onRetry={() => refetch()}
          onRowClick={(row) => setDetailSeed(row)}
          page={meta?.page || page}
          totalPages={meta?.totalPages || 1}
          totalItems={meta?.total}
          hasPreviousPage={meta?.hasPreviousPage}
          hasNextPage={meta?.hasNextPage}
          onPageChange={setPage}
        />
      )}

      {/* Read-Only Transaction Details Drawer (GET /api/v1/platform-fees/{id}) */}
      {detailSeed && activeDetail && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Platform fee transaction details"
          onClick={() => setDetailSeed(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-card h-full overflow-y-auto shadow-[var(--shadow-level-3)] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-6">
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border-slate pb-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display font-bold text-xl text-on-surface">
                      Fee Transaction Details
                    </h2>
                    {(isDetailLoading || isDetailFetching) && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                    <StatusBadge status={activeDetail.status} />
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatPKR(activeDetail.amount)}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-text-subtle break-all pt-0.5">
                    ID: {activeDetail.id}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailSeed(null)}
                  aria-label="Close fee details"
                  className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-page cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailErrInfo && (
                <ErrorState
                  title={detailErrInfo.title}
                  message={detailErrInfo.message}
                  onRetry={() => refetchDetail()}
                />
              )}

              {/* Transaction Summary */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-primary" />
                  <span>Transaction Ledger Record</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-text-muted block">Fee Amount</span>
                    <span className="font-bold text-lg text-on-surface tabular-nums mt-0.5 block">
                      {formatPKR(activeDetail.amount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Currency</span>
                    <span className="font-medium text-on-surface mt-0.5 block">
                      {activeDetail.currency || 'PKR'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Reference</span>
                    <span className="font-mono font-medium text-on-surface break-all mt-0.5 block">
                      {activeDetail.reference || activeDetail.transactionId || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Associated Order</span>
                    <span className="font-mono font-medium text-on-surface break-all mt-0.5 block">
                      {activeDetail.orderNumber || activeDetail.orderId || '—'}
                    </span>
                  </div>
                </div>

                {(activeDetail.description || activeDetail.notes) && (
                  <div className="pt-2 text-xs space-y-1">
                    <span className="text-text-muted block">Notes</span>
                    <p className="text-on-surface leading-relaxed whitespace-pre-line">
                      {activeDetail.description || activeDetail.notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Seller Relation Details */}
              <div className="space-y-3 border-t border-border-slate pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-primary" />
                  <span>Seller Details</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-text-muted block">Business / Seller</span>
                    <span className="font-semibold text-on-surface mt-0.5 block">
                      {activeDetail.seller?.businessName ||
                        activeDetail.seller?.business_name ||
                        activeDetail.seller?.name ||
                        '—'}
                    </span>
                    {activeDetail.seller?.user?.name &&
                      activeDetail.seller?.businessName && (
                        <span className="text-[11px] text-text-muted block">
                          Owner: {activeDetail.seller.user.name}
                        </span>
                      )}
                  </div>

                  <div>
                    <span className="text-text-muted block">Seller ID</span>
                    <span className="font-mono text-[11px] text-on-surface break-all mt-0.5 block">
                      {activeDetail.seller?.id || activeDetail.sellerId || '—'}
                    </span>
                  </div>

                  {(activeDetail.seller?.businessEmail ||
                    activeDetail.seller?.business_email ||
                    activeDetail.seller?.user?.email) && (
                    <div>
                      <span className="text-text-muted block">Email</span>
                      <span className="text-on-surface mt-0.5 inline-flex items-center gap-1 break-all">
                        <Mail className="w-3 h-3 text-text-subtle shrink-0" />
                        <span>
                          {activeDetail.seller?.businessEmail ||
                            activeDetail.seller?.business_email ||
                            activeDetail.seller?.user?.email}
                        </span>
                      </span>
                    </div>
                  )}

                  {(activeDetail.seller?.businessPhone ||
                    activeDetail.seller?.business_phone ||
                    activeDetail.seller?.user?.phone) && (
                    <div>
                      <span className="text-text-muted block">Phone</span>
                      <span className="text-on-surface tabular-nums mt-0.5 inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-text-subtle shrink-0" />
                        <span>
                          {activeDetail.seller?.businessPhone ||
                            activeDetail.seller?.business_phone ||
                            activeDetail.seller?.user?.phone}
                        </span>
                      </span>
                    </div>
                  )}

                  {activeDetail.seller?.city && (
                    <div>
                      <span className="text-text-muted block">City</span>
                      <span className="text-on-surface mt-0.5 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-text-subtle shrink-0" />
                        <span>{activeDetail.seller.city}</span>
                      </span>
                    </div>
                  )}

                  {activeDetail.shopName && (
                    <div>
                      <span className="text-text-muted block">Shop</span>
                      <span className="font-medium text-on-surface mt-0.5 block">
                        {activeDetail.shopName}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Timestamps */}
              <div className="space-y-3 border-t border-border-slate pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  <span>Audit Timestamps</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                  <div>
                    <span className="text-text-muted block">Created At</span>
                    <span className="font-medium text-on-surface mt-0.5 block">
                      {activeDetail.created_at
                        ? formatDateTime(activeDetail.created_at)
                        : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Updated At</span>
                    <span className="font-medium text-on-surface mt-0.5 block">
                      {activeDetail.updated_at
                        ? formatDateTime(activeDetail.updated_at)
                        : '—'}
                    </span>
                  </div>
                  {activeDetail.collectedAt && (
                    <div>
                      <span className="text-text-muted block">Collected At</span>
                      <span className="font-medium text-on-surface mt-0.5 block">
                        {formatDateTime(activeDetail.collectedAt)}
                      </span>
                    </div>
                  )}
                  {activeDetail.settledAt && (
                    <div>
                      <span className="text-text-muted block">Settled At</span>
                      <span className="font-medium text-on-surface mt-0.5 block">
                        {formatDateTime(activeDetail.settledAt)}
                      </span>
                    </div>
                  )}
                  {activeDetail.waivedAt && (
                    <div>
                      <span className="text-text-muted block">Waived At</span>
                      <span className="font-medium text-on-surface mt-0.5 block">
                        {formatDateTime(activeDetail.waivedAt)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Strictly Read-Only Footer */}
            <div className="p-4 border-t border-border-slate bg-surface-page flex items-center justify-between gap-2">
              <span className="text-[11px] text-text-muted">
                Read-only ledger record
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDetailSeed(null)}
              >
                <span>Close</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
