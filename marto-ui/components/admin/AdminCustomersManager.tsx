"use client";

import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Eye,
  X,
  Loader2,
  UserCheck,
  UserX,
  Mail,
  Phone,
  MapPin,
  ShoppingBag,
  Calendar,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Camera,
  Trash2,
  SlidersHorizontal,
  User,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { toast } from "sonner";
import {
  useAdminCustomers,
  useAdminCustomerDetail,
  useAdminCustomerActions,
} from "@/hooks/queries/useMarketplaceQueries";
import { validateAvatarFile } from "@/services/user.service";
import { updateCustomerStatusSchema } from "@/lib/schemas";
import { AdminCustomerListItem, CustomerAccountStatus } from "@/types";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { SafeImage } from "@/components/ui/SafeImage";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDate, formatDateTime, formatPKR } from "@/lib/format";

type CustomerSortField =
  | "user.created_at"
  | "user.name"
  | "user.email"
  | "user.status"
  | "user.last_login_at";

const CUSTOMER_STATUS_OPTIONS: Array<{
  value: CustomerAccountStatus;
  label: string;
}> = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "PENDING", label: "Pending" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "DISABLED", label: "Disabled" },
  { value: "REMOVED", label: "Removed" },
];

const RESTRICTIVE_STATUSES: CustomerAccountStatus[] = [
  "INACTIVE",
  "SUSPENDED",
  "DISABLED",
  "REMOVED",
];

const statusFormSchema = updateCustomerStatusSchema.extend({
  reason: z.string().optional(),
});

type StatusFormValues = z.infer<typeof statusFormSchema>;

interface QuickStatusConfirmState {
  customerId: string;
  customerName: string;
  currentStatus: CustomerAccountStatus;
  nextStatus: CustomerAccountStatus;
}

interface StatusModalState {
  customerId: string;
  customerName: string;
  currentStatus: CustomerAccountStatus;
}

function getInitials(name?: string | null): string {
  if (!name?.trim()) return "C";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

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

function requiresReason(status: CustomerAccountStatus): boolean {
  return RESTRICTIVE_STATUSES.includes(status);
}

export function AdminCustomersManager() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CustomerAccountStatus | "">("");
  const [sortBy, setSortBy] = useState<CustomerSortField>("user.created_at");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");

  const {
    data: customersRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAdminCustomers({
    page,
    limit: 10,
    search: search.trim() || undefined,
    status: statusFilter || undefined,
    sortBy,
    sortOrder,
  });

  const actions = useAdminCustomerActions();

  const [detailSeed, setDetailSeed] = useState<AdminCustomerListItem | null>(null);
  const [quickConfirm, setQuickConfirm] = useState<QuickStatusConfirmState | null>(null);
  const [quickReason, setQuickReason] = useState("");
  const [statusModal, setStatusModal] = useState<StatusModalState | null>(null);
  const [removeAvatarTarget, setRemoveAvatarTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    data: detailRes,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminCustomerDetail(detailSeed?.id, Boolean(detailSeed?.id));

  const detailData = detailRes?.data;
  const activeAccount =
    detailData?.account ||
    (detailSeed
      ? {
          id: detailSeed.id,
          name: detailSeed.name,
          email: detailSeed.email,
          role: detailSeed.role,
          status: detailSeed.status,
          profile_pic: detailSeed.profile_pic,
          is_email_verified: detailSeed.is_email_verified,
          created_at: detailSeed.created_at,
          updated_at: undefined,
          last_login_at: detailSeed.last_login_at,
        }
      : null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors: statusFormErrors },
  } = useForm<StatusFormValues>({
    resolver: zodResolver(statusFormSchema),
    defaultValues: { status: "ACTIVE", reason: "" },
  });

  const selectedModalStatus = watch("status");
  const reasonValue = watch("reason");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (removeAvatarTarget) {
        if (!actions.removeCustomerAvatar.isPending) setRemoveAvatarTarget(null);
      } else if (statusModal) {
        if (!actions.updateCustomerStatus.isPending) setStatusModal(null);
      } else if (quickConfirm) {
        if (!actions.updateCustomerStatus.isPending) {
          setQuickConfirm(null);
          setQuickReason("");
        }
      } else if (detailSeed) {
        setDetailSeed(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    removeAvatarTarget,
    statusModal,
    quickConfirm,
    detailSeed,
    actions.removeCustomerAvatar.isPending,
    actions.updateCustomerStatus.isPending,
  ]);

  const openStatusModal = (
    customerId: string,
    customerName: string,
    currentStatus: CustomerAccountStatus,
  ) => {
    reset({ status: currentStatus, reason: "" });
    setStatusModal({ customerId, customerName, currentStatus });
  };

  const openQuickConfirm = (
    customerId: string,
    customerName: string,
    currentStatus: CustomerAccountStatus,
    nextStatus: CustomerAccountStatus,
  ) => {
    setQuickReason("");
    setQuickConfirm({
      customerId,
      customerName,
      currentStatus,
      nextStatus,
    });
  };

  const handleSortColumn = (colKey: string) => {
    const mappedSort: CustomerSortField | null =
      colKey === "user.name" ||
      colKey === "user.email" ||
      colKey === "user.status" ||
      colKey === "user.created_at" ||
      colKey === "user.last_login_at"
        ? colKey
        : null;

    if (!mappedSort) return;

    if (sortBy === mappedSort) {
      setSortOrder((prev) => (prev === "DESC" ? "ASC" : "DESC"));
    } else {
      setSortBy(mappedSort);
      setSortOrder(
        mappedSort === "user.created_at" || mappedSort === "user.last_login_at"
          ? "DESC"
          : "ASC",
      );
    }
    setPage(1);
  };

  const handleConfirmQuickStatus = async () => {
    if (!quickConfirm) return;

    const needsReason = requiresReason(quickConfirm.nextStatus);
    if (needsReason && !quickReason.trim()) {
      toast.error("Please provide a reason for this status change.");
      return;
    }

    try {
      const res = await actions.updateCustomerStatus.mutateAsync({
        customerId: quickConfirm.customerId,
        status: quickConfirm.nextStatus,
        reason: quickReason.trim() || undefined,
      });

      toast.success(
        extractResponseMessage(
          res,
          `Customer account status updated to ${quickConfirm.nextStatus}.`,
        ),
      );
      setQuickConfirm(null);
      setQuickReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed.");
    }
  };

  const onSubmitStatusModal = async (values: StatusFormValues) => {
    if (!statusModal) return;

    if (values.status === statusModal.currentStatus) {
      toast.info("Customer account is already in that status.");
      return;
    }

    if (requiresReason(values.status) && !values.reason?.trim()) {
      toast.error("Please provide a reason for this status change.");
      return;
    }

    try {
      const res = await actions.updateCustomerStatus.mutateAsync({
        customerId: statusModal.customerId,
        status: values.status,
        reason: values.reason?.trim() || undefined,
      });

      toast.success(
        extractResponseMessage(
          res,
          `Customer account status updated to ${values.status}.`,
        ),
      );
      setStatusModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed.");
    }
  };

  const handleAvatarFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeAccount) return;

    const validationError = validateAvatarFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      const res = await actions.updateCustomerAvatar.mutateAsync({
        customerId: activeAccount.id,
        file,
      });
      toast.success(
        extractResponseMessage(
          res,
          "Customer profile picture updated successfully.",
        ),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Profile picture upload failed.",
      );
    }
  };

  const handleConfirmRemoveAvatar = async () => {
    if (!removeAvatarTarget) return;
    try {
      const res = await actions.removeCustomerAvatar.mutateAsync(
        removeAvatarTarget.id,
      );
      toast.success(
        extractResponseMessage(
          res,
          "Customer profile picture removed successfully.",
        ),
      );
      setRemoveAvatarTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to remove profile picture.",
      );
    }
  };

  const renderStatusActions = (
    customer: { id: string; name: string; status: CustomerAccountStatus },
    compact = false,
  ) => {
    const status = String(
      customer.status || "",
    ).toUpperCase() as CustomerAccountStatus;

    return (
      <>
        {status !== "ACTIVE" && status !== "REMOVED" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              openQuickConfirm(customer.id, customer.name, status, "ACTIVE")
            }
            className="text-status-success border-emerald-200 hover:bg-emerald-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Activate</span>
          </Button>
        )}

        {status === "ACTIVE" && (
          <Button
            type="button"
            variant="destructive-outline"
            size="sm"
            onClick={() =>
              openQuickConfirm(customer.id, customer.name, status, "SUSPENDED")
            }
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Suspend</span>
          </Button>
        )}

        {!compact && status !== "DISABLED" && status !== "REMOVED" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              openQuickConfirm(customer.id, customer.name, status, "DISABLED")
            }
            className="text-amber-700 border-amber-200 hover:bg-amber-50"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Disable</span>
          </Button>
        )}

        {!compact && status !== "REMOVED" && (
          <Button
            type="button"
            variant="destructive-outline"
            size="sm"
            onClick={() =>
              openQuickConfirm(customer.id, customer.name, status, "REMOVED")
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove</span>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => openStatusModal(customer.id, customer.name, status)}
          title="Change account status"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{compact ? "Status" : "Change Status"}</span>
        </Button>
      </>
    );
  };

  const customers = customersRes?.data || [];
  const meta = customersRes?.meta;

  const columns: DataTableColumn<AdminCustomerListItem>[] = [
    {
      key: "user.name",
      header: "Customer & Contact",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[230px]">
          <div className="relative w-10 h-10 rounded-xl border border-border-slate bg-surface-container-low overflow-hidden shrink-0 flex items-center justify-center">
            {row.profile_pic ? (
              <SafeImage
                key={row.profile_pic}
                src={row.profile_pic}
                alt={row.name || "Customer avatar"}
                fill
                sizes="40px"
                fallbackIcon={
                  <span className="text-xs font-bold text-primary">
                    {getInitials(row.name)}
                  </span>
                }
              />
            ) : (
              <span className="text-xs font-bold text-primary">
                {getInitials(row.name)}
              </span>
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold text-on-surface truncate">
              {row.name || "Unnamed Customer"}
            </p>
            <p className="text-xs text-text-muted truncate">{row.email}</p>
            <div className="inline-flex items-center gap-1 text-[11px]">
              {row.is_email_verified ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <UserCheck className="w-3 h-3" />
                  <span>Verified</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                  <UserX className="w-3 h-3" />
                  <span>Unverified</span>
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "user.status",
      header: "Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "user.created_at",
      header: "Joined",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.created_at)}
        </span>
      ),
    },
    {
      key: "user.last_login_at",
      header: "Last Login",
      sortable: true,
      render: (row) =>
        row.last_login_at ? (
          <span className="text-xs text-on-surface-variant tabular-nums whitespace-nowrap">
            {formatDateTime(row.last_login_at)}
          </span>
        ) : (
          <span className="text-xs text-text-subtle italic">Never</span>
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
            aria-label={`View details for ${row.name || row.email}`}
            title="View Customer Details"
          >
            <Eye className="w-4 h-4" />
            <span className="sr-only sm:not-sr-only">View</span>
          </Button>
          {renderStatusActions(row, true)}
        </div>
      ),
    },
  ];

  const isReasonRequired = requiresReason(selectedModalStatus);
  const isReasonMissing = isReasonRequired && !reasonValue?.trim();
  const isSameStatus = selectedModalStatus === statusModal?.currentStatus;

  const quickNeedsReason = quickConfirm
    ? requiresReason(quickConfirm.nextStatus)
    : false;
  const quickReasonMissing = quickNeedsReason && !quickReason.trim();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-on-surface">
          Customer Management
        </h1>
        <p className="text-sm text-text-muted mt-0.5">
          Govern customer accounts, manage account statuses, inspect profile and
          address records, and moderate profile avatars.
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
            placeholder="Search customer name or email..."
            className="sm:max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as CustomerAccountStatus | "");
              setPage(1);
            }}
            aria-label="Filter customers by status"
            className="h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="DISABLED">Disabled</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="PENDING">Pending</option>
            <option value="REMOVED">Removed</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as CustomerSortField);
              setPage(1);
            }}
            aria-label="Sort customers by field"
            className="h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="user.created_at">Sort: Joined Date</option>
            <option value="user.name">Sort: Customer Name</option>
            <option value="user.email">Sort: Email Address</option>
            <option value="user.status">Sort: Status</option>
            <option value="user.last_login_at">Sort: Last Login</option>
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
        data={customers}
        columns={columns}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        isFetching={isFetching}
        error={error instanceof Error ? error.message : null}
        onRetry={() => refetch()}
        emptyTitle="No customer accounts found"
        emptyDescription="Customer accounts matching your search or status filter will appear here."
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

      {/* Quick Status Transition Modal (with optional reason) */}
      {quickConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm status change"
          onClick={() => {
            if (!actions.updateCustomerStatus.isPending) {
              setQuickConfirm(null);
              setQuickReason("");
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Change Status to {quickConfirm.nextStatus}?
                </h2>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                  You are updating &quot;{quickConfirm.customerName}&quot; from{" "}
                  <strong>{quickConfirm.currentStatus}</strong> to{" "}
                  <strong>{quickConfirm.nextStatus}</strong>.
                  {quickNeedsReason
                    ? " This will immediately restrict customer login access while preserving historical order records."
                    : " This will immediately take effect on the customer account."}
                </p>
              </div>
              <button
                type="button"
                disabled={actions.updateCustomerStatus.isPending}
                onClick={() => {
                  setQuickConfirm(null);
                  setQuickReason("");
                }}
                aria-label="Close"
                className="p-1 text-text-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {quickNeedsReason && (
              <div className="space-y-1.5">
                <label
                  htmlFor="quick-status-reason"
                  className="text-xs font-semibold text-on-surface block"
                >
                  Reason / Notes <span className="text-status-danger">*</span>
                </label>
                <textarea
                  id="quick-status-reason"
                  value={quickReason}
                  onChange={(e) => setQuickReason(e.target.value)}
                  rows={3}
                  placeholder="Enter reason for this status change..."
                  className="w-full px-3 py-2.5 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface placeholder:text-text-subtle focus:outline-none focus:border-primary-container resize-none"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={actions.updateCustomerStatus.isPending}
                onClick={() => {
                  setQuickConfirm(null);
                  setQuickReason("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={quickNeedsReason ? "destructive" : "pill"}
                disabled={
                  actions.updateCustomerStatus.isPending || quickReasonMissing
                }
                onClick={handleConfirmQuickStatus}
              >
                {actions.updateCustomerStatus.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>Set {quickConfirm.nextStatus}</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Full Status Selection & Confirmation Modal */}
      {statusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Update customer account status"
          onClick={() => {
            if (!actions.updateCustomerStatus.isPending) setStatusModal(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Update Customer Account Status
                </h2>
                <p className="text-xs font-semibold text-primary mt-0.5">
                  {statusModal.customerName}
                </p>
              </div>
              <button
                type="button"
                disabled={actions.updateCustomerStatus.isPending}
                onClick={() => setStatusModal(null)}
                aria-label="Close status modal"
                className="p-1 text-text-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-text-muted">
              <span>Current Status:</span>
              <StatusBadge status={statusModal.currentStatus} size="sm" />
            </div>

            <form
              onSubmit={handleSubmit(onSubmitStatusModal)}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="customer-status-select"
                  className="text-xs font-semibold text-on-surface block"
                >
                  New Account Status *
                </label>
                <select
                  id="customer-status-select"
                  {...register("status")}
                  className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
                >
                  {CUSTOMER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({opt.value})
                    </option>
                  ))}
                </select>
                {statusFormErrors.status && (
                  <p className="text-xs text-status-danger">
                    {statusFormErrors.status.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="customer-status-reason"
                  className="text-xs font-semibold text-on-surface block"
                >
                  Reason / Notes
                  {isReasonRequired && (
                    <span className="text-status-danger"> *</span>
                  )}
                </label>
                <textarea
                  id="customer-status-reason"
                  {...register("reason")}
                  rows={3}
                  placeholder="Enter reason for this status change..."
                  className="w-full px-3 py-2.5 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface placeholder:text-text-subtle focus:outline-none focus:border-primary-container resize-none"
                />
                {statusFormErrors.reason && (
                  <p className="text-xs text-status-danger">
                    {statusFormErrors.reason.message}
                  </p>
                )}
              </div>

              {isReasonRequired &&
                selectedModalStatus !== statusModal.currentStatus && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    Confirming will immediately apply{" "}
                    <strong>{selectedModalStatus}</strong> to this customer
                    account.
                  </p>
                )}

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={actions.updateCustomerStatus.isPending}
                  onClick={() => setStatusModal(null)}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  variant={isReasonRequired ? "destructive" : "pill"}
                  disabled={
                    actions.updateCustomerStatus.isPending ||
                    isSameStatus ||
                    isReasonMissing
                  }
                >
                  {actions.updateCustomerStatus.isPending && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>Confirm Status Update</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Avatar Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(removeAvatarTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveAvatarTarget(null);
        }}
        title="Remove Customer Profile Picture?"
        description={`This will permanently remove the profile picture for ${
          removeAvatarTarget?.name || "this customer"
        }. They will revert to default initials until a new photo is uploaded.`}
        confirmLabel="Remove Picture"
        variant="destructive"
        isLoading={actions.removeCustomerAvatar.isPending}
        onConfirm={handleConfirmRemoveAvatar}
      />

      {/* Hidden Avatar File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleAvatarFileSelected}
      />

      {/* Single Customer Detail Slide-Over Drawer */}
      {detailSeed && activeAccount && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Customer details drawer"
          onClick={() => setDetailSeed(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-card h-full overflow-y-auto shadow-[var(--shadow-level-3)] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-6">
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border-slate pb-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="relative w-14 h-14 rounded-2xl border border-border-slate bg-surface-container-low overflow-hidden shrink-0 flex items-center justify-center">
                    {activeAccount.profile_pic ? (
                      <SafeImage
                        key={activeAccount.profile_pic}
                        src={activeAccount.profile_pic}
                        alt={activeAccount.name || "Customer avatar"}
                        fill
                        sizes="56px"
                        fallbackIcon={
                          <span className="text-base font-bold text-primary">
                            {getInitials(activeAccount.name)}
                          </span>
                        }
                      />
                    ) : (
                      <span className="text-base font-bold text-primary">
                        {getInitials(activeAccount.name)}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display font-bold text-xl text-on-surface truncate">
                        {detailData?.customer?.full_name ||
                          activeAccount.name ||
                          "Customer Details"}
                      </h2>
                      {(isDetailLoading || isDetailFetching) && (
                        <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={activeAccount.status} />
                      <Badge
                        variant={
                          activeAccount.is_email_verified
                            ? "success"
                            : "warning"
                        }
                        size="sm"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>
                          {activeAccount.is_email_verified
                            ? "Verified Email"
                            : "Unverified Email"}
                        </span>
                      </Badge>
                    </div>
                    <p className="text-[11px] font-mono text-text-subtle break-all pt-0.5">
                      Account ID: {activeAccount.id}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailSeed(null)}
                  aria-label="Close customer details"
                  className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-page cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailError && (
                <ErrorState
                  title="Could not refresh full customer details"
                  message={
                    detailError instanceof Error
                      ? detailError.message
                      : "Failed to retrieve customer details from backend."
                  }
                  onRetry={() => refetchDetail()}
                />
              )}

              {/* Avatar Moderation Controls */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-on-surface">
                    Profile Avatar Management
                  </p>
                  <p className="text-[11px] text-text-muted">
                    JPEG, PNG, or WebP up to 5 MB.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={actions.updateCustomerAvatar.isPending}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {actions.updateCustomerAvatar.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {activeAccount.profile_pic
                        ? "Replace Photo"
                        : "Upload Photo"}
                    </span>
                  </Button>

                  {activeAccount.profile_pic && (
                    <Button
                      type="button"
                      variant="destructive-outline"
                      size="sm"
                      disabled={actions.removeCustomerAvatar.isPending}
                      onClick={() =>
                        setRemoveAvatarTarget({
                          id: activeAccount.id,
                          name:
                            detailData?.customer?.full_name ||
                            activeAccount.name ||
                            activeAccount.email,
                        })
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Account Information */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                  <span>Account Information</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-text-muted block">Account Name</span>
                    <span className="font-semibold text-on-surface mt-0.5 block">
                      {activeAccount.name || "Not specified"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Email Address</span>
                    <span className="font-medium text-on-surface mt-0.5 inline-flex items-center gap-1 break-all">
                      <Mail className="w-3 h-3 text-text-subtle shrink-0" />
                      <span>{activeAccount.email}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Role</span>
                    <span className="font-mono font-medium text-on-surface mt-0.5 block">
                      {activeAccount.role || "CUSTOMER"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Last Login</span>
                    <span className="font-medium text-on-surface mt-0.5 inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 text-text-subtle shrink-0" />
                      <span>
                        {activeAccount.last_login_at
                          ? formatDateTime(activeAccount.last_login_at)
                          : "Never"}
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Account Created</span>
                    <span className="font-medium text-on-surface mt-0.5 inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3 h-3 text-text-subtle shrink-0" />
                      <span>{formatDateTime(activeAccount.created_at)}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Last Updated</span>
                    <span className="font-medium text-on-surface mt-0.5 block tabular-nums">
                      {activeAccount.updated_at
                        ? formatDateTime(activeAccount.updated_at)
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Customer Profile Details */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-primary" />
                  <span>Customer Profile</span>
                </h3>
                {detailData?.customer ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-text-muted block">Full Name</span>
                      <span className="font-semibold text-on-surface mt-0.5 block">
                        {detailData.customer.full_name || "Not specified"}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-muted block">Phone Number</span>
                      <span className="font-mono font-medium text-on-surface mt-0.5 inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-text-subtle shrink-0" />
                        <span>
                          {detailData.customer.phone || "Not specified"}
                        </span>
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-text-muted block">
                        Customer Record ID
                      </span>
                      <span className="text-[11px] font-mono text-text-subtle mt-0.5 block break-all">
                        {detailData.customer.id}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    {isDetailLoading
                      ? "Loading customer profile..."
                      : "No separate customer profile details attached."}
                  </p>
                )}
              </div>

              {/* Saved Addresses */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  <span>
                    Saved Addresses ({detailData?.addresses?.length ?? 0})
                  </span>
                </h3>
                {detailData?.addresses && detailData.addresses.length > 0 ? (
                  <div className="space-y-2">
                    {detailData.addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="rounded-lg border border-border-slate bg-surface-card p-3 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-on-surface">
                            {addr.full_name}
                          </span>
                          {addr.is_default && (
                            <Badge variant="success" size="sm">
                              Default
                            </Badge>
                          )}
                        </div>
                        <p className="text-on-surface-variant leading-relaxed">
                          {addr.address_line}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted">
                          <span>
                            {addr.city}
                            {addr.postal_code ? ` · ${addr.postal_code}` : ""}
                          </span>
                          <span className="font-mono">{addr.phone}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    {isDetailLoading
                      ? "Loading saved addresses..."
                      : "No saved delivery addresses on file."}
                  </p>
                )}
              </div>

              {/* Orders Summary */}
              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-primary" />
                  <span>Orders ({detailData?.orders?.length ?? 0})</span>
                </h3>
                {detailData?.orders && detailData.orders.length > 0 ? (
                  <div className="space-y-2">
                    {detailData.orders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-lg border border-border-slate bg-surface-card p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-mono font-semibold text-on-surface truncate">
                            {order.order_number ||
                              order.orderNumber ||
                              order.id}
                          </p>
                          <p className="text-[11px] text-text-muted tabular-nums">
                            {order.created_at
                              ? formatDate(order.created_at)
                              : "—"}
                            {order.payment_method
                              ? ` · ${order.payment_method}`
                              : ""}
                          </p>
                        </div>
                        <div className="text-right space-y-1 shrink-0">
                          {(order.status || order.order_status) && (
                            <StatusBadge
                              status={order.status || order.order_status || ""}
                              size="sm"
                            />
                          )}
                          {(order.total !== undefined ||
                            order.total_amount !== undefined) && (
                            <p className="font-semibold text-on-surface tabular-nums">
                              {formatPKR(order.total ?? order.total_amount)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    {isDetailLoading
                      ? "Loading customer orders..."
                      : "No orders placed by this customer yet."}
                  </p>
                )}
              </div>
            </div>

            {/* Contextual Drawer Footer Actions */}
            <div className="p-4 border-t border-border-slate bg-surface-page flex flex-wrap items-center justify-end gap-2">
              {renderStatusActions(activeAccount, false)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}