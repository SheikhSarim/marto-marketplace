"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Truck,
  Plus,
  Search,
  SlidersHorizontal,
  RotateCcw,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  Star,
  Ban,
  CheckCircle2,
  Upload,
  X,
  Loader2,
  Mail,
  User,
  Calendar,
  Hash,
  AlertCircle,
} from "lucide-react";
import {
  useAdminShippingCompanies,
  useAdminShippingCompanyDetail,
  useAdminShippingCompanyMutations,
} from "@/hooks/queries/useMarketplaceQueries";
import { validateShippingLogoFile } from "@/services/shippingCompany.service";
import { shippingCompanyFormSchema } from "@/lib/schemas";
import { ApiError } from "@/lib/api/errors";
import { formatDateTime, formatPKR } from "@/lib/format";
import {
  CreateShippingCompanyDto,
  ShippingCompany,
  ShippingCompanyQueryParams,
  ShippingCompanySortBy,
  UpdateShippingCompanyDto,
} from "@/types";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SafeImage } from "@/components/ui/SafeImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ShippingCompanyFormValues = z.infer<typeof shippingCompanyFormSchema>;

const SORT_BY_OPTIONS: Array<{ value: ShippingCompanySortBy; label: string }> =
  [
    { value: "company.createdAt", label: "Created Date" },
    { value: "company.companyName", label: "Company Name" },
    { value: "company.sameCityCharge", label: "Same-City Charge" },
    { value: "company.nationwideCharge", label: "Nationwide Charge" },
  ];

const LIMIT_OPTIONS = [10, 25, 50, 100];

function getFriendlyApiError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.statusCode === 401) {
      return "Your Super Admin session has expired. Please sign in again.";
    }
    if (err.statusCode === 403) {
      return "Access forbidden. Super Admin privileges are required for this action.";
    }
    if (err.statusCode === 404) {
      return err.message || "Shipping company record was not found.";
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function parseChargeNumber(
  value: string | number | null | undefined,
): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function formatChargeDisplay(
  value: string | number | null | undefined,
): string {
  const parsed = parseChargeNumber(value);
  return parsed !== null ? formatPKR(parsed) : "—";
}

export function AdminShippingCompaniesManager() {
  // Listing query state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [enabledFilter, setEnabledFilter] = useState<"" | "true" | "false">("");
  const [defaultFilter, setDefaultFilter] = useState<"" | "true" | "false">("");
  const [sortBy, setSortBy] =
    useState<ShippingCompanySortBy>("company.createdAt");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Modal, drawer & confirmation state
  const [formModalState, setFormModalState] = useState<
    { mode: "create" } | { mode: "edit"; company: ShippingCompany } | null
  >(null);
  const [formServerError, setFormServerError] = useState<string | null>(null);
  const [detailSeed, setDetailSeed] = useState<ShippingCompany | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ShippingCompany | null>(
    null,
  );
  const [removeLogoTarget, setRemoveLogoTarget] =
    useState<ShippingCompany | null>(null);
  const [busyRowAction, setBusyRowAction] = useState<{
    id: string;
    action: "status" | "default";
  } | null>(null);

  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Escape closes detail drawer or form modal cleanly
  useEffect(() => {
    if (!detailSeed && !formModalState) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (formModalState) {
        setFormModalState(null);
        setFormServerError(null);
      } else if (detailSeed && !deleteTarget && !removeLogoTarget) {
        setDetailSeed(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [detailSeed, formModalState, deleteTarget, removeLogoTarget]);

  const queryParams: ShippingCompanyQueryParams = useMemo(
    () => ({
      page,
      limit,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(enabledFilter !== "" ? { isEnabled: enabledFilter === "true" } : {}),
      ...(defaultFilter !== "" ? { isDefault: defaultFilter === "true" } : {}),
      sortBy,
      sortOrder,
    }),
    [
      page,
      limit,
      debouncedSearch,
      enabledFilter,
      defaultFilter,
      sortBy,
      sortOrder,
    ],
  );

  const {
    data: companiesRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAdminShippingCompanies(queryParams);

  const {
    data: defaultCarrierRes,
    isLoading: isDefaultLoading,
    refetch: refetchDefault,
  } = useAdminShippingCompanies({ isDefault: true, limit: 1, page: 1 });

  const {
    data: detailRes,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminShippingCompanyDetail(detailSeed?.id, Boolean(detailSeed?.id));

  const mutations = useAdminShippingCompanyMutations();

  const companies = companiesRes?.data || [];
  const meta = companiesRes?.meta;
  const defaultCarrier = defaultCarrierRes?.data?.[0] || null;
  const activeDetail = detailRes?.data || detailSeed;

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
    enabledFilter !== "" ||
    defaultFilter !== "" ||
    sortBy !== "company.createdAt" ||
    sortOrder !== "DESC",
  );

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setEnabledFilter("");
    setDefaultFilter("");
    setSortBy("company.createdAt");
    setSortOrder("DESC");
    setPage(1);
  };

  // React Hook Form for Create & Edit modals
  const form = useForm<ShippingCompanyFormValues>({
    resolver: zodResolver(shippingCompanyFormSchema),
    defaultValues: {
      companyName: "",
      contactName: "",
      contactEmail: "",
      sameCityCharge: 0,
      nationwideCharge: 0,
    },
  });

  const openCreateModal = () => {
    setFormServerError(null);
    form.reset({
      companyName: "",
      contactName: "",
      contactEmail: "",
      sameCityCharge: 0,
      nationwideCharge: 0,
    });
    setFormModalState({ mode: "create" });
  };

  const openEditModal = (company: ShippingCompany) => {
    setFormServerError(null);
    form.reset({
      companyName: company.companyName || "",
      contactName: company.contactName || "",
      contactEmail: company.contactEmail || "",
      sameCityCharge: parseChargeNumber(company.sameCityCharge) ?? 0,
      nationwideCharge: parseChargeNumber(company.nationwideCharge) ?? 0,
    });
    setFormModalState({ mode: "edit", company });
  };

  const handleSubmitForm = async (values: ShippingCompanyFormValues) => {
    if (!formModalState) return;
    setFormServerError(null);

    const trimmedCompany = values.companyName.trim();
    const trimmedContactName = values.contactName?.trim() || "";
    const trimmedContactEmail = values.contactEmail?.trim() || "";

    try {
      if (formModalState.mode === "create") {
        const dto: CreateShippingCompanyDto = {
          companyName: trimmedCompany,
          sameCityCharge: Number(values.sameCityCharge),
          nationwideCharge: Number(values.nationwideCharge),
          ...(trimmedContactName ? { contactName: trimmedContactName } : {}),
          ...(trimmedContactEmail ? { contactEmail: trimmedContactEmail } : {}),
        };

        const res = await mutations.createCompany.mutateAsync(dto);
        toast.success(res.message || "Shipping company created successfully.");
        setFormModalState(null);
        setPage(1);
      } else {
        const target = formModalState.company;
        const dto: UpdateShippingCompanyDto = {
          companyName: trimmedCompany,
          sameCityCharge: Number(values.sameCityCharge),
          nationwideCharge: Number(values.nationwideCharge),
          ...(trimmedContactName
            ? { contactName: trimmedContactName }
            : target.contactName
              ? { contactName: null }
              : {}),
          ...(trimmedContactEmail
            ? { contactEmail: trimmedContactEmail }
            : target.contactEmail
              ? { contactEmail: null }
              : {}),
        };

        const res = await mutations.updateCompany.mutateAsync({
          id: target.id,
          dto,
        });
        toast.success(res.message || "Shipping company updated successfully.");
        if (detailSeed?.id === target.id && res.data) {
          setDetailSeed(res.data);
        }
        setFormModalState(null);
      }
    } catch (err) {
      const msg = getFriendlyApiError(
        err,
        formModalState.mode === "create"
          ? "Failed to create shipping company."
          : "Failed to update shipping company.",
      );
      setFormServerError(msg);
      toast.error(msg);
    }
  };

  const handleToggleStatus = async (company: ShippingCompany) => {
    const nextEnabled = !company.isEnabled;
    setBusyRowAction({ id: company.id, action: "status" });
    try {
      const res = await mutations.updateCompanyStatus.mutateAsync({
        id: company.id,
        isEnabled: nextEnabled,
      });
      toast.success(
        res.message ||
          `${company.companyName} ${nextEnabled ? "enabled" : "disabled"}.`,
      );
      if (detailSeed?.id === company.id && res.data) {
        setDetailSeed(res.data);
      }
    } catch (err) {
      toast.error(
        getFriendlyApiError(err, "Failed to update shipping company status."),
      );
    } finally {
      setBusyRowAction(null);
    }
  };

  const handleSetDefault = async (company: ShippingCompany) => {
    if (company.isDefault) return;
    setBusyRowAction({ id: company.id, action: "default" });
    try {
      const res = await mutations.setDefaultCompany.mutateAsync(company.id);
      toast.success(
        res.message ||
          `${company.companyName} set as default shipping carrier.`,
      );
      if (detailSeed?.id === company.id && res.data) {
        setDetailSeed(res.data);
      }
    } catch (err) {
      toast.error(
        getFriendlyApiError(err, "Failed to set default shipping company."),
      );
    } finally {
      setBusyRowAction(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await mutations.deleteCompany.mutateAsync(deleteTarget.id);
      toast.success(
        (res as { message?: string })?.message ||
          `${deleteTarget.companyName} removed successfully.`,
      );
      if (detailSeed?.id === deleteTarget.id) {
        setDetailSeed(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        getFriendlyApiError(err, "Failed to delete shipping company."),
      );
    }
  };

  const handleLogoFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
    companyId: string,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationErr = validateShippingLogoFile(file);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }

    try {
      const res = await mutations.uploadCompanyLogo.mutateAsync({
        id: companyId,
        file,
      });
      toast.success(res.message || "Shipping company logo uploaded.");
      if (detailSeed?.id === companyId && res.data) {
        setDetailSeed(res.data);
      }
    } catch (err) {
      toast.error(getFriendlyApiError(err, "Failed to upload company logo."));
    }
  };

  const handleConfirmRemoveLogo = async () => {
    if (!removeLogoTarget) return;
    try {
      const res = await mutations.removeCompanyLogo.mutateAsync(
        removeLogoTarget.id,
      );
      toast.success(res.message || "Shipping company logo removed.");
      if (detailSeed?.id === removeLogoTarget.id && res.data) {
        setDetailSeed(res.data);
      }
      setRemoveLogoTarget(null);
    } catch (err) {
      toast.error(getFriendlyApiError(err, "Failed to remove company logo."));
    }
  };

  const handleHeaderSort = (key: string) => {
    const validSortKeys: ShippingCompanySortBy[] = [
      "company.companyName",
      "company.createdAt",
      "company.sameCityCharge",
      "company.nationwideCharge",
    ];
    if (!validSortKeys.includes(key as ShippingCompanySortBy)) return;

    const nextSortBy = key as ShippingCompanySortBy;
    if (sortBy === nextSortBy) {
      setSortOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"));
    } else {
      setSortBy(nextSortBy);
      setSortOrder(nextSortBy === "company.companyName" ? "ASC" : "DESC");
    }
    setPage(1);
  };

  const columns: DataTableColumn<ShippingCompany>[] = [
    {
      key: "company.companyName",
      header: "Carrier & Contact",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[230px]">
          <div className="relative w-10 h-10 rounded-xl border border-border-slate bg-surface-page overflow-hidden shrink-0">
            <SafeImage
              src={row.logoUrl}
              alt={row.companyName}
              fill
              sizes="40px"
              className="object-contain p-1"
              fallbackIcon={<Truck className="w-4 h-4 text-outline" />}
            />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-on-surface truncate max-w-[180px]">
                {row.companyName}
              </span>
              {row.isDefault && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/12 text-amber-800 border border-amber-500/25">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                  Default
                </span>
              )}
            </div>
            <p className="text-xs text-text-muted truncate max-w-[240px]">
              {[row.contactName, row.contactEmail]
                .filter(Boolean)
                .join(" · ") || "No contact details"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "company.sameCityCharge",
      header: "Same-City Rate",
      sortable: true,
      align: "right",
      render: (row) => (
        <span className="font-mono text-sm font-semibold text-on-surface tabular-nums whitespace-nowrap">
          {formatChargeDisplay(row.sameCityCharge)}
        </span>
      ),
    },
    {
      key: "company.nationwideCharge",
      header: "Nationwide Rate",
      sortable: true,
      align: "right",
      render: (row) => (
        <span className="font-mono text-sm font-semibold text-on-surface tabular-nums whitespace-nowrap">
          {formatChargeDisplay(row.nationwideCharge)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border tracking-wide ${
            row.isEnabled
              ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25"
              : "bg-rose-500/12 text-rose-700 border-rose-500/25"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              row.isEnabled ? "bg-status-success" : "bg-status-danger"
            }`}
          />
          <span>{row.isEnabled ? "Enabled" : "Disabled"}</span>
        </span>
      ),
    },
    {
      key: "company.createdAt",
      header: "Created",
      sortable: true,
      render: (row) => (
        <div className="text-xs text-text-muted whitespace-nowrap tabular-nums">
          <p className="text-on-surface font-medium">
            {formatDateTime(row.createdAt)}
          </p>
          <p className="text-[11px] text-text-muted mt-0.5">
            Updated {formatDateTime(row.updatedAt)}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => {
        const isStatusBusy =
          busyRowAction?.id === row.id && busyRowAction.action === "status";
        const isDefaultBusy =
          busyRowAction?.id === row.id && busyRowAction.action === "default";

        return (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailSeed(row)}
              title="Inspect carrier details"
              aria-label={`Inspect ${row.companyName}`}
            >
              <Eye className="w-4 h-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openEditModal(row)}
              title="Edit shipping company"
              aria-label={`Edit ${row.companyName}`}
            >
              <Pencil className="w-4 h-4" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isStatusBusy}
              onClick={() => handleToggleStatus(row)}
              title={row.isEnabled ? "Disable carrier" : "Enable carrier"}
            >
              {isStatusBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : row.isEnabled ? (
                <Ban className="w-3.5 h-3.5 text-rose-600" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              )}
              <span>{row.isEnabled ? "Disable" : "Enable"}</span>
            </Button>

            {!row.isDefault && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDefaultBusy}
                onClick={() => handleSetDefault(row)}
                title="Set as active default carrier"
              >
                {isDefaultBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Star className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>Set Default</span>
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDeleteTarget(row)}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
              title="Remove shipping company"
              aria-label={`Delete ${row.companyName}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        );
      },
    },
  ];

  const isMutatingForm =
    mutations.createCompany.isPending || mutations.updateCompany.isPending;

  return (
    <div className="space-y-6">
      {/* Active Default Carrier Summary Card */}
      <section
        aria-label="Active default shipping carrier"
        className="rounded-2xl border border-border-slate bg-surface-card p-5 shadow-[var(--shadow-level-1)]"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative w-14 h-14 rounded-2xl border border-border-slate bg-surface-page overflow-hidden shrink-0">
              {defaultCarrier ? (
                <SafeImage
                  src={defaultCarrier.logoUrl}
                  alt={defaultCarrier.companyName}
                  fill
                  sizes="56px"
                  className="object-contain p-1.5"
                  fallbackIcon={<Truck className="w-6 h-6 text-primary" />}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-outline">
                  <Truck className="w-6 h-6" />
                </div>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Active Default Carrier
                </span>
                {defaultCarrier && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      defaultCarrier.isEnabled
                        ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25"
                        : "bg-amber-500/12 text-amber-800 border-amber-500/25"
                    }`}
                  >
                    {defaultCarrier.isEnabled
                      ? "Enabled"
                      : "Disabled (Needs Attention)"}
                  </span>
                )}
              </div>

              {isDefaultLoading ? (
                <div className="h-5 w-48 rounded bg-surface-container-low animate-pulse" />
              ) : defaultCarrier ? (
                <>
                  <h2 className="font-display font-bold text-lg text-on-surface truncate">
                    {defaultCarrier.companyName}
                  </h2>
                  <p className="text-xs text-text-muted">
                    {[defaultCarrier.contactName, defaultCarrier.contactEmail]
                      .filter(Boolean)
                      .join(" · ") || "No contact info configured"}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-display font-semibold text-base text-on-surface">
                    No Default Carrier Assigned
                  </h2>
                  <p className="text-xs text-text-muted">
                    Choose a carrier below and click &ldquo;Set Default&rdquo;
                    to designate the marketplace default.
                  </p>
                </>
              )}
            </div>
          </div>

          {defaultCarrier && (
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-5 border-l border-border-slate pl-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">
                    Same-City
                  </p>
                  <p className="font-mono text-sm font-bold text-on-surface tabular-nums">
                    {formatChargeDisplay(defaultCarrier.sameCityCharge)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">
                    Nationwide
                  </p>
                  <p className="font-mono text-sm font-bold text-on-surface tabular-nums">
                    {formatChargeDisplay(defaultCarrier.nationwideCharge)}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDetailSeed(defaultCarrier)}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Manage Carrier</span>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Action & Filter Toolbar */}
      <section className="rounded-2xl border border-border-slate bg-surface-card p-5 shadow-[var(--shadow-level-1)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-muted">
            <SlidersHorizontal className="w-4 h-4 text-primary" />
            <span>Search, Filter &amp; Sort Carriers</span>
            {typeof meta?.total === "number" && (
              <span className="text-on-surface font-bold tabular-nums">
                ({meta.total} total)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFetching}
              onClick={() => {
                refetch();
                refetchDefault();
              }}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </Button>
            <Button type="button" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              <span>Add Shipping Company</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by company name..."
              aria-label="Search shipping companies by name"
              className="pl-9"
            />
          </div>

          <select
            value={enabledFilter}
            onChange={(e) => {
              setEnabledFilter(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
            aria-label="Filter by enabled status"
            className="h-10 rounded-xl border border-border-slate bg-surface-page px-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">All Statuses</option>
            <option value="true">Enabled Only</option>
            <option value="false">Disabled Only</option>
          </select>

          <select
            value={defaultFilter}
            onChange={(e) => {
              setDefaultFilter(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
            aria-label="Filter by default carrier flag"
            className="h-10 rounded-xl border border-border-slate bg-surface-page px-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Default &amp; Non-Default</option>
            <option value="true">Default Carrier Only</option>
            <option value="false">Non-Default Only</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as ShippingCompanySortBy);
              setPage(1);
            }}
            aria-label="Sort carriers by field"
            className="h-10 rounded-xl border border-border-slate bg-surface-page px-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {SORT_BY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Sort: {opt.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as "ASC" | "DESC");
                setPage(1);
              }}
              aria-label="Sort direction"
              className="h-10 flex-1 rounded-xl border border-border-slate bg-surface-page px-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="DESC">Desc</option>
              <option value="ASC">Asc</option>
            </select>

            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="h-10 w-24 rounded-xl border border-border-slate bg-surface-page px-2.5 text-sm text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              {LIMIT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} / pg
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      {error ? (
        <ErrorState
          title="Unable to load shipping companies"
          message={getFriendlyApiError(
            error,
            "Failed to load shipping companies. Please retry.",
          )}
          onRetry={() => refetch()}
        />
      ) : !isLoading && companies.length === 0 ? (
        <div className="rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)]">
          <EmptyState
            icon={<Truck className="w-7 h-7" />}
            title={
              hasActiveFilters
                ? "No shipping companies match your filters"
                : "No shipping companies configured yet"
            }
            description={
              hasActiveFilters
                ? "Try clearing your search query or adjusting the enabled/default filters."
                : "Add your first logistics carrier with same-city and nationwide rates."
            }
            action={
              hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Filters</span>
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={openCreateModal}>
                  <Plus className="w-4 h-4" />
                  <span>Add Shipping Company</span>
                </Button>
              )
            }
          />
        </div>
      ) : (
        <DataTable
          data={companies}
          columns={columns}
          keyExtractor={(row) => row.id}
          isLoading={isLoading}
          isFetching={isFetching}
          page={meta?.page ?? page}
          totalPages={
            meta?.totalPages ??
            Math.max(1, Math.ceil((meta?.total ?? companies.length) / limit))
          }
          totalItems={meta?.total ?? companies.length}
          hasPreviousPage={meta?.hasPreviousPage}
          hasNextPage={meta?.hasNextPage}
          onPageChange={(nextPage) => setPage(nextPage)}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleHeaderSort}
          onRowClick={(row) => setDetailSeed(row)}
        />
      )}

      {/* Create / Edit Modal */}
      {formModalState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shipping-company-modal-title"
          onClick={() => {
            if (!isMutatingForm) {
              setFormModalState(null);
              setFormServerError(null);
            }
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-3)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-border-slate flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="shipping-company-modal-title"
                    className="font-display font-bold text-base text-on-surface"
                  >
                    {formModalState.mode === "create"
                      ? "Add Shipping Company"
                      : "Edit Shipping Company"}
                  </h3>
                  <p className="text-xs text-text-muted">
                    {formModalState.mode === "create"
                      ? "Configure carrier identity, contact details, and PKR shipping rates."
                      : `Update rates or contact info for ${formModalState.company.companyName}.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isMutatingForm}
                onClick={() => {
                  setFormModalState(null);
                  setFormServerError(null);
                }}
                className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-container-low transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={form.handleSubmit(handleSubmitForm)}
              className="p-6 space-y-4"
            >
              {formServerError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{formServerError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="sc-companyName"
                  className="block text-xs font-semibold text-on-surface"
                >
                  Company Name <span className="text-rose-600">*</span>
                </label>
                <Input
                  id="sc-companyName"
                  placeholder="e.g., TCS Express, Leopards Courier"
                  {...form.register("companyName")}
                />
                {form.formState.errors.companyName && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.companyName.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="sc-contactName"
                    className="block text-xs font-semibold text-on-surface"
                  >
                    Contact Person
                  </label>
                  <Input
                    id="sc-contactName"
                    placeholder="e.g., Bilal Ahmed"
                    {...form.register("contactName")}
                  />
                  {form.formState.errors.contactName && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.contactName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="sc-contactEmail"
                    className="block text-xs font-semibold text-on-surface"
                  >
                    Contact Email
                  </label>
                  <Input
                    id="sc-contactEmail"
                    type="email"
                    placeholder="support@carrier.pk"
                    {...form.register("contactEmail")}
                  />
                  {form.formState.errors.contactEmail && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.contactEmail.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="sc-sameCityCharge"
                    className="block text-xs font-semibold text-on-surface"
                  >
                    Same-City Charge (PKR){" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    id="sc-sameCityCharge"
                    type="number"
                    step="0.01"
                    min={0}
                    {...form.register("sameCityCharge", {
                      valueAsNumber: true,
                    })}
                  />
                  {form.formState.errors.sameCityCharge && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.sameCityCharge.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="sc-nationwideCharge"
                    className="block text-xs font-semibold text-on-surface"
                  >
                    Nationwide Charge (PKR){" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    id="sc-nationwideCharge"
                    type="number"
                    step="0.01"
                    min={0}
                    {...form.register("nationwideCharge", {
                      valueAsNumber: true,
                    })}
                  />
                  {form.formState.errors.nationwideCharge && (
                    <p className="text-xs text-rose-600">
                      {form.formState.errors.nationwideCharge.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-border-slate flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isMutatingForm}
                  onClick={() => {
                    setFormModalState(null);
                    setFormServerError(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isMutatingForm}>
                  {isMutatingForm && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {formModalState.mode === "create"
                      ? "Create Carrier"
                      : "Save Changes"}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Carrier Details Slide-Over Drawer */}
      {detailSeed && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-surface-midnight/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shipping-detail-drawer-title"
          onClick={() => setDetailSeed(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-card border-l border-border-slate h-full flex flex-col shadow-[var(--shadow-level-3)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-border-slate flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Shipping Carrier Details
                </p>
                <h3
                  id="shipping-detail-drawer-title"
                  className="font-display font-bold text-lg text-on-surface truncate"
                >
                  {activeDetail?.companyName || "Loading carrier..."}
                </h3>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => refetchDetail()}
                  disabled={isDetailFetching}
                  title="Refresh carrier details"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isDetailFetching ? "animate-spin" : ""}`}
                  />
                </Button>
                <button
                  type="button"
                  onClick={() => setDetailSeed(null)}
                  className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-container-low transition-colors"
                  aria-label="Close carrier details"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailError && (
                <ErrorState
                  title="Failed to refresh carrier details"
                  message={getFriendlyApiError(
                    detailError,
                    "Unable to load latest carrier details.",
                  )}
                  onRetry={() => refetchDetail()}
                />
              )}

              {isDetailLoading && !activeDetail ? (
                <div className="py-12 flex items-center justify-center text-sm text-text-muted gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span>Loading carrier record...</span>
                </div>
              ) : activeDetail ? (
                <>
                  {/* Logo Upload / Replace / Remove Card */}
                  <div className="rounded-2xl border border-border-slate bg-surface-page/70 p-4 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="relative w-20 h-20 rounded-2xl border border-border-slate bg-surface-card overflow-hidden shrink-0">
                        <SafeImage
                          src={activeDetail.logoUrl}
                          alt={activeDetail.companyName}
                          fill
                          sizes="80px"
                          className="object-contain p-2"
                          fallbackIcon={
                            <Truck className="w-7 h-7 text-outline" />
                          }
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <p className="text-xs font-semibold text-on-surface">
                            Carrier Logo
                          </p>
                          <p className="text-[11px] text-text-muted">
                            JPEG, PNG, or WebP up to 5 MB.
                          </p>
                        </div>

                        <input
                          ref={logoFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handleLogoFileSelected(e, activeDetail.id)
                          }
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={mutations.uploadCompanyLogo.isPending}
                            onClick={() => logoFileInputRef.current?.click()}
                          >
                            {mutations.uploadCompanyLogo.isPending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {activeDetail.logoUrl
                                ? "Replace Logo"
                                : "Upload Logo"}
                            </span>
                          </Button>

                          {activeDetail.logoUrl && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={mutations.removeCompanyLogo.isPending}
                              onClick={() => setRemoveLogoTarget(activeDetail)}
                              className="text-rose-600 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove Logo</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status & Default Summary */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border-slate p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        Operational Status
                      </p>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                          activeDetail.isEnabled
                            ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25"
                            : "bg-rose-500/12 text-rose-700 border-rose-500/25"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            activeDetail.isEnabled
                              ? "bg-status-success"
                              : "bg-status-danger"
                          }`}
                        />
                        {activeDetail.isEnabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>

                    <div className="rounded-xl border border-border-slate p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        Default Assignment
                      </p>
                      {activeDetail.isDefault ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                          Active Default Carrier
                        </span>
                      ) : (
                        <span className="text-xs text-text-muted font-medium">
                          Secondary Carrier
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Shipping Charges */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border-slate bg-surface-page/50 p-4 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        Same-City Charge
                      </p>
                      <p className="font-mono text-lg font-bold text-on-surface tabular-nums">
                        {formatChargeDisplay(activeDetail.sameCityCharge)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border-slate bg-surface-page/50 p-4 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        Nationwide Charge
                      </p>
                      <p className="font-mono text-lg font-bold text-on-surface tabular-nums">
                        {formatChargeDisplay(activeDetail.nationwideCharge)}
                      </p>
                    </div>
                  </div>

                  {/* Contact & Record Metadata */}
                  <div className="rounded-2xl border border-border-slate divide-y divide-border-slate text-sm">
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs text-text-muted">
                        <User className="w-3.5 h-3.5" />
                        Contact Name
                      </span>
                      <span className="font-medium text-on-surface text-right">
                        {activeDetail.contactName || "—"}
                      </span>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs text-text-muted">
                        <Mail className="w-3.5 h-3.5" />
                        Contact Email
                      </span>
                      <span className="font-medium text-on-surface text-right break-all">
                        {activeDetail.contactEmail || "—"}
                      </span>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs text-text-muted">
                        <Hash className="w-3.5 h-3.5" />
                        Carrier UUID
                      </span>
                      <span className="font-mono text-xs text-text-muted text-right break-all">
                        {activeDetail.id}
                      </span>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs text-text-muted">
                        <Calendar className="w-3.5 h-3.5" />
                        Created
                      </span>
                      <span className="text-xs text-on-surface tabular-nums">
                        {formatDateTime(activeDetail.createdAt)}
                      </span>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs text-text-muted">
                        <Calendar className="w-3.5 h-3.5" />
                        Last Updated
                      </span>
                      <span className="text-xs text-on-surface tabular-nums">
                        {formatDateTime(activeDetail.updatedAt)}
                      </span>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Drawer Footer Actions */}
            {activeDetail && (
              <div className="p-4 border-t border-border-slate bg-surface-page flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(activeDetail)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      busyRowAction?.id === activeDetail.id &&
                      busyRowAction.action === "status"
                    }
                    onClick={() => handleToggleStatus(activeDetail)}
                  >
                    {activeDetail.isEnabled ? (
                      <Ban className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    <span>{activeDetail.isEnabled ? "Disable" : "Enable"}</span>
                  </Button>

                  {!activeDetail.isDefault && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        busyRowAction?.id === activeDetail.id &&
                        busyRowAction.action === "default"
                      }
                      onClick={() => handleSetDefault(activeDetail)}
                    >
                      <Star className="w-3.5 h-3.5 text-amber-600" />
                      <span>Set Default</span>
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteTarget(activeDetail)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Soft Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove Shipping Company"
        description={
          deleteTarget
            ? `Are you sure you want to remove "${deleteTarget.companyName}"? This soft-deletes the carrier from active selection.`
            : ""
        }
        confirmLabel="Remove Carrier"
        variant="destructive"
        isLoading={mutations.deleteCompany.isPending}
        onConfirm={handleConfirmDelete}
      />

      {/* Remove Logo Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(removeLogoTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveLogoTarget(null);
        }}
        title="Remove Carrier Logo"
        description={
          removeLogoTarget
            ? `Remove the uploaded logo image for "${removeLogoTarget.companyName}"?`
            : ""
        }
        confirmLabel="Remove Logo"
        variant="destructive"
        isLoading={mutations.removeCompanyLogo.isPending}
        onConfirm={handleConfirmRemoveLogo}
      />
    </div>
  );
}
