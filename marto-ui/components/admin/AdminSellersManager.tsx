"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  Eye,
  Ban,
  Trash2,
  RotateCcw,
  Building2,
  User,
  Store,
  MapPin,
  Mail,
  ShieldCheck,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";
import {
  useAdminSellers,
  useAdminSellerDetail,
  useAdminSellerActions,
} from "@/hooks/queries/useMarketplaceQueries";
import {
  rejectSellerSchema,
  disableSellerSchema,
  removeSellerSchema,
  enableSellerSchema,
} from "@/lib/schemas";
import { Seller, SellerStatus } from "@/types";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDate } from "@/lib/format";

type SortField =
  | "seller.created_at"
  | "seller.business_name"
  | "seller.business_email"
  | "seller.status";

type GovernanceMode = "REJECT" | "DISABLE" | "ENABLE" | "REMOVE";

interface GovernanceModalState {
  mode: GovernanceMode;
  seller: Seller;
}

const governanceReasonSchema = z.object({
  reason: z.string().trim().max(500, "Note must be 500 characters or fewer."),
});

type GovernanceFormValues = z.infer<typeof governanceReasonSchema>;

function extractResponseMessage(res: unknown, fallback: string): string {
  if (typeof res === "string" && res.trim()) return res.trim();
  if (res && typeof res === "object") {
    const obj = res as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message.trim()) {
      return obj.message.trim();
    }
  }
  return fallback;
}

export function AdminSellersManager() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SellerStatus | "">("");
  const [sortBy, setSortBy] = useState<SortField>("seller.created_at");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");

  const {
    data: sellersRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAdminSellers({
    page,
    limit: 10,
    search: search.trim() || undefined,
    status: statusFilter || undefined,
    sortBy,
    sortOrder,
  });

  const actions = useAdminSellerActions();

  const [detailSeed, setDetailSeed] = useState<Seller | null>(null);
  const [approveTarget, setApproveTarget] = useState<Seller | null>(null);
  const [governanceModal, setGovernanceModal] =
    useState<GovernanceModalState | null>(null);

  const {
    data: detailRes,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminSellerDetail(detailSeed?.id, Boolean(detailSeed?.id));

  const activeDetail = detailRes?.data || detailSeed;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<GovernanceFormValues>({
    resolver: zodResolver(governanceReasonSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (governanceModal) {
        setGovernanceModal(null);
      } else if (detailSeed && !approveTarget) {
        setDetailSeed(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [governanceModal, detailSeed, approveTarget]);

  const openGovernanceModal = (mode: GovernanceMode, seller: Seller) => {
    reset({ reason: "" });
    setGovernanceModal({ mode, seller });
  };

  const handleSortColumn = (colKey: string) => {
    const mappedSort: SortField | null =
      colKey === "seller.business_name" ||
      colKey === "seller.business_email" ||
      colKey === "seller.status" ||
      colKey === "seller.created_at"
        ? colKey
        : null;

    if (!mappedSort) return;

    if (sortBy === mappedSort) {
      setSortOrder((prev) => (prev === "DESC" ? "ASC" : "DESC"));
    } else {
      setSortBy(mappedSort);
      setSortOrder(mappedSort === "seller.created_at" ? "DESC" : "ASC");
    }
    setPage(1);
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;
    try {
      const res = await actions.approveSeller.mutateAsync(approveTarget.id);
      toast.success(
        extractResponseMessage(
          res,
          "Seller application approved and shop activated.",
        ),
      );
      setApproveTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Approval failed.");
    }
  };

  const onSubmitGovernance = async (values: GovernanceFormValues) => {
    if (!governanceModal) return;
    const { mode, seller } = governanceModal;

    if (mode === "REJECT") {
      const parsed = rejectSellerSchema.safeParse(values);
      if (!parsed.success) {
        setError("reason", { message: parsed.error.issues[0]?.message });
        return;
      }
    } else if (mode === "DISABLE") {
      const parsed = disableSellerSchema.safeParse(values);
      if (!parsed.success) {
        setError("reason", { message: parsed.error.issues[0]?.message });
        return;
      }
    } else if (mode === "REMOVE") {
      const parsed = removeSellerSchema.safeParse(values);
      if (!parsed.success) {
        setError("reason", { message: parsed.error.issues[0]?.message });
        return;
      }
    } else {
      const parsed = enableSellerSchema.safeParse(values);
      if (!parsed.success) {
        setError("reason", { message: parsed.error.issues[0]?.message });
        return;
      }
    }

    try {
      let res: unknown;
      if (mode === "REJECT") {
        res = await actions.rejectSeller.mutateAsync({
          sellerId: seller.id,
          reason: values.reason,
        });
        toast.success(
          extractResponseMessage(res, "Seller application rejected."),
        );
      } else if (mode === "DISABLE") {
        res = await actions.disableSeller.mutateAsync({
          sellerId: seller.id,
          reason: values.reason,
        });
        toast.success(extractResponseMessage(res, "Seller account disabled."));
      } else if (mode === "ENABLE") {
        res = await actions.enableSeller.mutateAsync({
          sellerId: seller.id,
          reason: values.reason,
        });
        toast.success(
          extractResponseMessage(res, "Seller account re-enabled."),
        );
      } else {
        res = await actions.removeSeller.mutateAsync({
          sellerId: seller.id,
          reason: values.reason,
        });
        toast.success(
          extractResponseMessage(res, "Seller account marked as removed."),
        );
      }

      setGovernanceModal(null);
      reset({ reason: "" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Seller action failed.");
    }
  };

  const isGovernancePending =
    actions.rejectSeller.isPending ||
    actions.disableSeller.isPending ||
    actions.enableSeller.isPending ||
    actions.removeSeller.isPending;

  const sellers = sellersRes?.data || [];
  const meta = sellersRes?.meta;

  const renderStatusActions = (seller: Seller, compact = false) => {
    const status = String(seller.status || "").toUpperCase();

    return (
      <>
        {status === "PENDING" && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setApproveTarget(seller)}
              className="text-status-success border-emerald-200 hover:bg-emerald-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve</span>
            </Button>
            <Button
              type="button"
              variant="destructive-outline"
              size="sm"
              onClick={() => openGovernanceModal("REJECT", seller)}
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Reject</span>
            </Button>
          </>
        )}

        {status === "APPROVED" && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openGovernanceModal("DISABLE", seller)}
              className="text-amber-700 border-amber-200 hover:bg-amber-50"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Disable</span>
            </Button>
            <Button
              type="button"
              variant="destructive-outline"
              size="sm"
              onClick={() => openGovernanceModal("REMOVE", seller)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </Button>
          </>
        )}

        {status === "DISABLED" && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openGovernanceModal("ENABLE", seller)}
              className="text-status-success border-emerald-200 hover:bg-emerald-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Enable</span>
            </Button>
            <Button
              type="button"
              variant="destructive-outline"
              size="sm"
              onClick={() => openGovernanceModal("REMOVE", seller)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </Button>
          </>
        )}

        {!compact && (status === "REJECTED" || status === "REMOVED") && (
          <span className="text-xs text-text-subtle">No actions available</span>
        )}
      </>
    );
  };

  const columns: DataTableColumn<Seller>[] = [
    {
      key: "seller.business_name",
      header: "Business & Applicant",
      sortable: true,
      render: (row) => {
        const primaryShop = row.shops?.[0];
        const extraShops = (row.shops?.length || 0) - 1;
        return (
          <div className="space-y-1 min-w-[200px]">
            <p className="font-semibold text-on-surface">
              {row.business_name ||
                row.businessName ||
                row.user?.name ||
                "Unnamed Seller"}
            </p>
            <p className="text-xs text-text-muted">
              {row.business_email ||
                row.email ||
                row.user?.email ||
                "No email provided"}
            </p>
            {(row.user?.name || primaryShop) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-subtle">
                {row.user?.name && (
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3" />
                    <span>{row.user.name}</span>
                  </span>
                )}
                {primaryShop && (
                  <span className="inline-flex items-center gap-1">
                    <span>&bull;</span>
                    <Store className="w-3 h-3" />
                    <span className="truncate max-w-[140px]">
                      {primaryShop.name}
                    </span>
                    <span className="font-semibold text-on-surface-variant">
                      ({primaryShop.status})
                    </span>
                    {extraShops > 0 && <span>+{extraShops}</span>}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "city",
      header: "Location",
      render: (row) =>
        row.city?.trim() ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-on-surface-variant">
            <MapPin className="w-3.5 h-3.5 text-text-subtle shrink-0" />
            <span>{row.city}</span>
          </span>
        ) : (
          <span className="text-xs text-text-subtle italic">Not specified</span>
        ),
    },
    {
      key: "seller.status",
      header: "Status",
      sortable: true,
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge status={row.status} />
          {(row.rejection_reason || row.rejectionReason) && (
            <p
              title={row.rejection_reason || row.rejectionReason || undefined}
              className="text-[11px] text-status-danger max-w-[210px] line-clamp-1"
            >
              {row.rejection_reason || row.rejectionReason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "seller.created_at",
      header: "Applied",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.created_at || row.registeredDate)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Governance",
      align: "right",
      render: (row) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDetailSeed(row)}
            aria-label={`View details for ${row.business_name || row.businessName || "seller"}`}
            title="View Seller Details"
          >
            <Eye className="w-4 h-4" />
            <span className="sr-only sm:not-sr-only">View</span>
          </Button>
          {renderStatusActions(row, true)}
        </div>
      ),
    },
  ];

  const modalCopy: Record<
    GovernanceMode,
    {
      title: string;
      subtitle: string;
      label: string;
      placeholder: string;
      confirmLabel: string;
      variant: "destructive" | "default" | "pill";
      required: boolean;
    }
  > = {
    REJECT: {
      title: "Reject Seller Application",
      subtitle:
        "Provide a compliance reason for rejecting this pending application. The applicant will receive this reason via notification.",
      label: "Rejection Reason *",
      placeholder:
        "Specify incomplete business documents or verification failure...",
      confirmLabel: "Confirm Rejection",
      variant: "destructive",
      required: true,
    },
    DISABLE: {
      title: "Disable Seller Account",
      subtitle:
        "Disabling this seller will deactivate all associated shops while keeping historical orders and financial records intact.",
      label: "Reason / Compliance Note *",
      placeholder: "Explain why this seller account is being disabled...",
      confirmLabel: "Disable Seller",
      variant: "destructive",
      required: true,
    },
    ENABLE: {
      title: "Re-Enable Seller Account",
      subtitle:
        "Re-enabling this seller will restore their approved status and re-activate associated shops.",
      label: "Activation Note (Optional)",
      placeholder:
        "Optional note for audit trail (e.g. compliance issue resolved)...",
      confirmLabel: "Enable Seller",
      variant: "pill",
      required: false,
    },
    REMOVE: {
      title: "Remove Seller Account",
      subtitle:
        "Marks this seller account as removed while preserving historical orders and transaction records.",
      label: "Removal Reason *",
      placeholder: "Document the governance reason for removing this seller...",
      confirmLabel: "Confirm Removal",
      variant: "destructive",
      required: true,
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-on-surface">
          Seller Applications &amp; Accounts
        </h1>
        <p className="text-sm text-text-muted mt-0.5">
          Review pending merchant applications, inspect shop records, and govern
          approved, disabled, or removed seller accounts.
        </p>
      </div>

      {/* Filters & Sort Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search business name, business email, or seller..."
            className="sm:max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as SellerStatus | "");
              setPage(1);
            }}
            aria-label="Filter sellers by status"
            className="h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="DISABLED">Disabled</option>
            <option value="REJECTED">Rejected</option>
            <option value="REMOVED">Removed</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortField);
              setPage(1);
            }}
            aria-label="Sort sellers by field"
            className="h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="seller.created_at">Sort: Applied Date</option>
            <option value="seller.business_name">Sort: Business Name</option>
            <option value="seller.business_email">Sort: Business Email</option>
            <option value="seller.status">Sort: Status</option>
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSortOrder((prev) => (prev === "DESC" ? "ASC" : "DESC"));
              setPage(1);
            }}
            className="h-11 px-3 font-mono text-xs"
          >
            {sortOrder}
          </Button>
        </div>
      </div>

      <DataTable
        data={sellers}
        columns={columns}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        isFetching={isFetching}
        error={error instanceof Error ? error.message : null}
        onRetry={() => refetch()}
        emptyTitle="No seller accounts found"
        emptyDescription="Seller applications submitted via /sell/register will appear here."
        page={meta?.page || page}
        totalPages={meta?.totalPages || 1}
        totalItems={meta?.total}
        hasPreviousPage={meta?.hasPreviousPage}
        hasNextPage={meta?.hasNextPage}
        onPageChange={setPage}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSortColumn}
      />

      {/* Approve Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(approveTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null);
        }}
        title="Approve Seller Application?"
        description={`Approving ${
          approveTarget?.business_name ||
          approveTarget?.businessName ||
          "this seller"
        } marks the account APPROVED, activates associated shops, and enables Seller Console access.`}
        confirmLabel="Approve Seller"
        isLoading={actions.approveSeller.isPending}
        onConfirm={handleConfirmApprove}
      />

      {/* Governance Reason / Confirmation Modal (Reject, Disable, Enable, Remove) */}
      {governanceModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isGovernancePending) setGovernanceModal(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-on-surface">
                  {modalCopy[governanceModal.mode].title}
                </h2>
                <p className="text-xs font-semibold text-primary mt-0.5">
                  {governanceModal.seller.business_name ||
                    governanceModal.seller.businessName ||
                    governanceModal.seller.user?.name}
                </p>
              </div>
              <button
                type="button"
                disabled={isGovernancePending}
                onClick={() => setGovernanceModal(null)}
                aria-label="Close modal"
                className="p-1 text-text-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-text-muted leading-relaxed">
              {modalCopy[governanceModal.mode].subtitle}
            </p>

            <form
              onSubmit={handleSubmit(onSubmitGovernance)}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-on-surface">
                  {modalCopy[governanceModal.mode].label}
                </label>
                <textarea
                  {...register("reason")}
                  rows={3}
                  placeholder={modalCopy[governanceModal.mode].placeholder}
                  className="w-full rounded-lg border border-border-slate bg-surface-card px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                />
                {errors.reason && (
                  <p className="text-xs text-status-danger">
                    {errors.reason.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isGovernancePending}
                  onClick={() => setGovernanceModal(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={modalCopy[governanceModal.mode].variant}
                  disabled={isGovernancePending}
                >
                  {isGovernancePending && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>{modalCopy[governanceModal.mode].confirmLabel}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Seller Detail Slide-Over Drawer */}
      {detailSeed && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Seller details drawer"
          onClick={() => setDetailSeed(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-card h-full overflow-y-auto shadow-[var(--shadow-level-3)] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-3 border-b border-border-slate pb-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display font-bold text-xl text-on-surface">
                      {activeDetail?.business_name ||
                        activeDetail?.businessName ||
                        "Seller Details"}
                    </h2>
                    {(isDetailLoading || isDetailFetching) && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeDetail?.status && (
                      <StatusBadge status={activeDetail.status} />
                    )}
                    <Badge
                      variant={activeDetail?.approved ? "success" : "secondary"}
                      size="sm"
                    >
                      {activeDetail?.approved
                        ? "Approved: Yes"
                        : "Approved: No"}
                    </Badge>
                  </div>
                  <p className="text-[11px] font-mono text-text-subtle break-all pt-1">
                    ID: {activeDetail?.id}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailSeed(null)}
                  aria-label="Close seller details"
                  className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-page cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailError && (
                <ErrorState
                  title="Could not refresh full seller details"
                  message={
                    detailError instanceof Error
                      ? detailError.message
                      : "Failed to retrieve seller details from backend."
                  }
                  onRetry={() => refetchDetail()}
                />
              )}

              {(activeDetail?.rejection_reason ||
                activeDetail?.rejectionReason) && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      Compliance / Rejection Reason
                    </p>
                    <p className="leading-relaxed">
                      {activeDetail.rejection_reason ||
                        activeDetail.rejectionReason}
                    </p>
                  </div>
                </div>
              )}

              {/* Business Information */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-primary" />
                  <span>Business Information</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-text-muted block">Business Name</span>
                    <span className="font-semibold text-on-surface mt-0.5 block">
                      {activeDetail?.business_name ||
                        activeDetail?.businessName ||
                        "Not specified"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">
                      Business Email
                    </span>
                    <span className="font-medium text-on-surface mt-0.5 block break-all">
                      {activeDetail?.business_email ||
                        activeDetail?.email ||
                        "Not specified"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">
                      City / Location
                    </span>
                    <span className="font-medium text-on-surface mt-0.5 block">
                      {activeDetail?.city?.trim()
                        ? activeDetail.city
                        : "Not specified"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Applied On</span>
                    <span className="font-medium text-on-surface mt-0.5 inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3 h-3 text-text-subtle" />
                      {formatDate(
                        activeDetail?.created_at ||
                          activeDetail?.registeredDate,
                      )}
                    </span>
                  </div>
                  {(activeDetail?.business_phone || activeDetail?.phone) && (
                    <div>
                      <span className="text-text-muted block">
                        Business Phone
                      </span>
                      <span className="font-mono font-medium text-on-surface mt-0.5 block">
                        {activeDetail.business_phone || activeDetail.phone}
                      </span>
                    </div>
                  )}
                  {(activeDetail?.business_address ||
                    activeDetail?.address) && (
                    <div className="sm:col-span-2">
                      <span className="text-text-muted block">
                        Business Address
                      </span>
                      <span className="font-medium text-on-surface mt-0.5 block">
                        {activeDetail.business_address || activeDetail.address}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Applicant / User Account */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-primary" />
                  <span>Applicant Account</span>
                </h3>
                {activeDetail?.user ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-on-surface text-sm">
                        {activeDetail.user.name}
                      </span>
                      <Badge
                        variant={
                          activeDetail.user.is_email_verified
                            ? "success"
                            : "warning"
                        }
                        size="sm"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>
                          {activeDetail.user.is_email_verified
                            ? "Email Verified"
                            : "Unverified"}
                        </span>
                      </Badge>
                    </div>
                    <p className="text-text-muted inline-flex items-center gap-1.5 break-all">
                      <Mail className="w-3.5 h-3.5 text-text-subtle shrink-0" />
                      <span>{activeDetail.user.email}</span>
                    </p>
                    <p className="text-[11px] font-mono text-text-subtle break-all">
                      User ID: {activeDetail.user.id}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    No applicant user info attached.
                  </p>
                )}
              </div>

              {/* Associated Shops */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-primary" />
                  <span>
                    Associated Shops ({activeDetail?.shops?.length || 0})
                  </span>
                </h3>
                {activeDetail?.shops && activeDetail.shops.length > 0 ? (
                  <div className="space-y-2">
                    {activeDetail.shops.map((shop) => (
                      <div
                        key={shop.id}
                        className="rounded-lg border border-border-slate bg-surface-card p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-on-surface truncate">
                            {shop.name}
                          </p>
                          <p className="text-[11px] font-mono text-text-subtle truncate">
                            {shop.id}
                          </p>
                        </div>
                        <StatusBadge status={shop.status} size="sm" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    No shops associated with this seller.
                  </p>
                )}
              </div>
            </div>

            {/* Contextual Drawer Actions */}
            {activeDetail && (
              <div className="p-4 border-t border-border-slate bg-surface-page flex flex-wrap items-center justify-end gap-2">
                {renderStatusActions(activeDetail, false)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
