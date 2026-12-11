'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus,
  Layers,
  Eye,
  Pencil,
  Ban,
  Trash2,
  RotateCcw,
  X,
  Loader2,
  Tags,
  Tag,
  Check,
  AlertTriangle,
  Calendar,
  Hash,
  FolderTree,
  Save,
  Undo2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useAdminCategories,
  useAdminProductTags,
  useAdminProductTagDetail,
  useAdminCategoryTagAssignments,
  useAdminProductTagMutations,
} from '@/hooks/queries/useMarketplaceQueries';
import { productTagSchema } from '@/lib/schemas';
import { Category, ProductTag, ProductTagStatus } from '@/types';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate, formatDateTime } from '@/lib/format';

type TagFormValues = z.infer<typeof productTagSchema>;

interface StatusConfirmState {
  tag: ProductTag;
  nextStatus: ProductTagStatus;
}

function extractResponseMessage(res: unknown, fallback: string): string {
  if (typeof res === 'string' && res.trim()) return res.trim();
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message.trim();
    }
  }
  return fallback;
}

function parseBulkTagNames(raw: string): {
  validNames: string[];
  oversizedNames: string[];
} {
  const parts = raw
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const validNames: string[] = [];
  const oversizedNames: string[] = [];

  for (const name of parts) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    if (name.length > 100) {
      oversizedNames.push(name);
    } else {
      validNames.push(name);
    }
  }

  return { validNames, oversizedNames };
}

export function AdminProductTagsManager() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const initialCategoryParam = searchParams.get('categoryId');

  const [activeTab, setActiveTab] = useState<'tags' | 'assignments'>(
    initialTabParam === 'assignments' ? 'assignments' : 'tags'
  );

  // Global Tags Tab state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductTagStatus | ''>('');
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<ProductTag | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [detailSeed, setDetailSeed] = useState<ProductTag | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<StatusConfirmState | null>(null);

  // Category Assignments Tab state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    initialCategoryParam || ''
  );
  const [pendingCategorySwitch, setPendingCategorySwitch] = useState<string | null>(null);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<ProductTagStatus | ''>('');
  const [draftTagIds, setDraftTagIds] = useState<string[]>([]);

  // Queries & Mutations
  const {
    data: filteredTagsRes,
    isLoading: tagsLoading,
    error: tagsError,
    refetch: refetchTags,
  } = useAdminProductTags(statusFilter || undefined);

  const {
    data: allTagsRes,
    isLoading: allTagsLoading,
    error: allTagsError,
    refetch: refetchAllTags,
  } = useAdminProductTags();

  const {
    data: detailRes,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminProductTagDetail(detailSeed?.id, Boolean(detailSeed?.id));

  const {
    data: categoriesRes,
    isLoading: categoriesLoading,
    error: categoriesError,
    refetch: refetchCategories,
  } = useAdminCategories();

  const mutations = useAdminProductTagMutations();

  // Platform categories only (exclude seller collections)
  const platformCategories = useMemo<Category[]>(() => {
    const raw = categoriesRes?.data || [];
    return raw.filter((c) => c.scope !== 'SELLER');
  }, [categoriesRes]);

  // Select first platform category automatically if none chosen
  const effectiveCategoryId = useMemo(() => {
    if (
      selectedCategoryId &&
      platformCategories.some((c) => c.id === selectedCategoryId)
    ) {
      return selectedCategoryId;
    }
    return platformCategories[0]?.id || '';
  }, [selectedCategoryId, platformCategories]);

  const selectedCategory = useMemo(
    () => platformCategories.find((c) => c.id === effectiveCategoryId) || null,
    [platformCategories, effectiveCategoryId]
  );

  const {
    data: assignmentsRes,
    isLoading: assignmentsLoading,
    isFetching: assignmentsFetching,
    error: assignmentsError,
    refetch: refetchAssignments,
  } = useAdminCategoryTagAssignments(
    effectiveCategoryId || undefined,
    Boolean(effectiveCategoryId)
  );

  const serverAssignedTags = useMemo(
    () => assignmentsRes?.data || [],
    [assignmentsRes]
  );

  const serverAssignedIds = useMemo(
    () => serverAssignedTags.map((t) => t.id),
    [serverAssignedTags]
  );

  // Sync draft state whenever category changes or fresh server assignments load
  useEffect(() => {
    setDraftTagIds(serverAssignedIds);
  }, [effectiveCategoryId, serverAssignedIds]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<TagFormValues>({
    resolver: zodResolver(productTagSchema),
    defaultValues: { name: '' },
  });

  const watchedTagName = watch('name') || '';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (tagModalOpen) {
        if (!mutations.createTag.isPending && !mutations.updateTag.isPending) {
          setTagModalOpen(false);
        }
      } else if (bulkModalOpen) {
        if (!mutations.createBulkTags.isPending) {
          setBulkModalOpen(false);
        }
      } else if (detailSeed && !statusConfirm) {
        setDetailSeed(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    tagModalOpen,
    bulkModalOpen,
    detailSeed,
    statusConfirm,
    mutations.createTag.isPending,
    mutations.updateTag.isPending,
    mutations.createBulkTags.isPending,
  ]);

  // Global Tags Filtering (client search on top of API status filter)
  const displayedTags = useMemo(() => {
    const list = filteredTagsRes?.data || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
    );
  }, [filteredTagsRes, search]);

  const allTags = useMemo(() => allTagsRes?.data || [], [allTagsRes]);

  const allTagsById = useMemo(() => {
    const map = new Map<string, ProductTag>();
    for (const t of allTags) map.set(t.id, t);
    for (const t of serverAssignedTags) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    return map;
  }, [allTags, serverAssignedTags]);

  const activeDetail = detailRes?.data || detailSeed;

  // Bulk parsed preview
  const bulkParsed = useMemo(() => parseBulkTagNames(bulkInput), [bulkInput]);

  // Unsaved changes tracking for assignments
  const assignmentDiff = useMemo(() => {
    const serverSet = new Set(serverAssignedIds);
    const draftSet = new Set(draftTagIds);
    const addedIds = draftTagIds.filter((id) => !serverSet.has(id));
    const removedIds = serverAssignedIds.filter((id) => !draftSet.has(id));
    return {
      addedIds,
      removedIds,
      hasUnsavedChanges: addedIds.length > 0 || removedIds.length > 0,
    };
  }, [serverAssignedIds, draftTagIds]);

  const availableAssignmentTags = useMemo(() => {
    const q = assignmentSearch.trim().toLowerCase();
    return allTags.filter((tag) => {
      if (assignmentStatusFilter && tag.status !== assignmentStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tag.name.toLowerCase().includes(q) || tag.slug.toLowerCase().includes(q)
      );
    });
  }, [allTags, assignmentSearch, assignmentStatusFilter]);

  const selectedAssignmentTags = useMemo(() => {
    return draftTagIds
      .map((id) => allTagsById.get(id))
      .filter((t): t is ProductTag => Boolean(t));
  }, [draftTagIds, allTagsById]);

  const openCreateModal = () => {
    setEditingTag(null);
    reset({ name: '' });
    setTagModalOpen(true);
  };

  const openEditModal = (tag: ProductTag) => {
    setEditingTag(tag);
    reset({ name: tag.name });
    setTagModalOpen(true);
  };

  const openBulkModal = () => {
    setBulkInput('');
    setBulkError(null);
    setBulkModalOpen(true);
  };

  const onSubmitSingleTag = async (values: TagFormValues) => {
    try {
      if (editingTag) {
        const res = await mutations.updateTag.mutateAsync({
          id: editingTag.id,
          dto: { name: values.name },
        });
        toast.success(
          extractResponseMessage(res, 'Product tag updated successfully.')
        );
      } else {
        const res = await mutations.createTag.mutateAsync({ name: values.name });
        toast.success(
          extractResponseMessage(res, 'Product tag created successfully.')
        );
      }
      setTagModalOpen(false);
      setEditingTag(null);
      reset({ name: '' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save product tag.');
    }
  };

  const onSubmitBulkTags = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkError(null);

    if (bulkParsed.oversizedNames.length > 0) {
      setBulkError(
        `${bulkParsed.oversizedNames.length} tag name(s) exceed 100 characters. Shorten them before submitting.`
      );
      return;
    }

    if (bulkParsed.validNames.length === 0) {
      setBulkError('Enter at least 1 valid tag name (separated by commas or new lines).');
      return;
    }

    if (bulkParsed.validNames.length > 100) {
      setBulkError(
        `You entered ${bulkParsed.validNames.length} unique tags. Maximum 100 tags are allowed per bulk request.`
      );
      return;
    }

    try {
      const res = await mutations.createBulkTags.mutateAsync({
        tags: bulkParsed.validNames.map((name) => ({ name })),
      });
      toast.success(
        extractResponseMessage(
          res,
          `${bulkParsed.validNames.length} product tag(s) created successfully.`
        )
      );
      setBulkModalOpen(false);
      setBulkInput('');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to create bulk product tags.';
      setBulkError(msg);
      toast.error(msg);
    }
  };

  const handleStatusChange = async (tag: ProductTag, nextStatus: ProductTagStatus) => {
    if (nextStatus === 'DISABLED' || nextStatus === 'REMOVED') {
      setStatusConfirm({ tag, nextStatus });
      return;
    }

    try {
      const res = await mutations.updateTagStatus.mutateAsync({
        id: tag.id,
        status: nextStatus,
      });
      toast.success(
        extractResponseMessage(res, `Product tag marked as ${nextStatus}.`)
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusConfirm) return;
    try {
      const res = await mutations.updateTagStatus.mutateAsync({
        id: statusConfirm.tag.id,
        status: statusConfirm.nextStatus,
      });
      toast.success(
        extractResponseMessage(
          res,
          `Product tag status updated to ${statusConfirm.nextStatus}.`
        )
      );
      setStatusConfirm(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleCategoryChangeRequest = (nextCatId: string) => {
    if (nextCatId === effectiveCategoryId) return;
    if (assignmentDiff.hasUnsavedChanges) {
      setPendingCategorySwitch(nextCatId);
      return;
    }
    setSelectedCategoryId(nextCatId);
  };

  const handleAddTagToDraft = (tag: ProductTag) => {
    if (tag.status !== 'ACTIVE') {
      toast.error(
        `Cannot assign "${tag.name}" because its status is ${tag.status}. Activate the tag first.`
      );
      return;
    }
    if (draftTagIds.includes(tag.id)) return;
    if (draftTagIds.length >= 100) {
      toast.error('Maximum 100 product tags can be assigned to a category.');
      return;
    }
    setDraftTagIds((prev) => [...prev, tag.id]);
  };

  const handleRemoveTagFromDraft = (tagId: string) => {
    setDraftTagIds((prev) => prev.filter((id) => id !== tagId));
  };

  const handleSaveAssignments = async () => {
    if (!effectiveCategoryId) return;
    if (draftTagIds.length > 100) {
      toast.error('Maximum 100 product tags can be assigned per category.');
      return;
    }

    try {
      const res = await mutations.updateCategoryAssignments.mutateAsync({
        categoryId: effectiveCategoryId,
        dto: { tagIds: draftTagIds },
      });
      toast.success(
        extractResponseMessage(res, 'Category tag assignments saved successfully.')
      );
      await refetchAssignments();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save tag assignments.'
      );
    }
  };

  const renderTagStatusActions = (tag: ProductTag) => {
    return (
      <>
        {tag.status !== 'ACTIVE' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutations.updateTagStatus.isPending}
            onClick={() => handleStatusChange(tag, 'ACTIVE')}
            className="text-status-success border-emerald-200 hover:bg-emerald-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Activate</span>
          </Button>
        )}
        {tag.status !== 'DISABLED' && tag.status !== 'REMOVED' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutations.updateTagStatus.isPending}
            onClick={() => handleStatusChange(tag, 'DISABLED')}
            className="text-amber-700 border-amber-200 hover:bg-amber-50"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Disable</span>
          </Button>
        )}
        {tag.status !== 'REMOVED' && (
          <Button
            type="button"
            variant="destructive-outline"
            size="sm"
            disabled={mutations.updateTagStatus.isPending}
            onClick={() => handleStatusChange(tag, 'REMOVED')}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove</span>
          </Button>
        )}
      </>
    );
  };

  const columns: DataTableColumn<ProductTag>[] = [
    {
      key: 'name',
      header: 'Tag Name',
      render: (row) => (
        <div className="flex items-center gap-2.5 min-w-[180px]">
          <div className="w-8 h-8 rounded-lg bg-surface-container-low border border-border-slate flex items-center justify-center shrink-0">
            <Tag className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="font-semibold text-on-surface">{row.name}</span>
        </div>
      ),
    },
    {
      key: 'slug',
      header: 'Slug',
      render: (row) => (
        <span className="font-mono text-xs text-text-muted">{row.slug}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'timestamps',
      header: 'Updated',
      render: (row) => (
        <span className="text-xs text-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.updated_at || row.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Governance',
      align: 'right',
      render: (row) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDetailSeed(row)}
            aria-label={`View details for ${row.name}`}
            title="View Tag Details"
          >
            <Eye className="w-4 h-4" />
            <span className="sr-only sm:not-sr-only">View</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openEditModal(row)}
            aria-label={`Edit ${row.name}`}
            title="Edit Tag"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="sr-only sm:not-sr-only">Edit</span>
          </Button>
          {renderTagStatusActions(row)}
        </div>
      ),
    },
  ];

  const isSingleSaving = mutations.createTag.isPending || mutations.updateTag.isPending;
  const nonActiveSelectedCount = selectedAssignmentTags.filter(
    (t) => t.status !== 'ACTIVE'
  ).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Product Tags &amp; Category Assignments
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Create and govern global product tags and assign curated tag sets to marketplace categories.
          </p>
        </div>

        {activeTab === 'tags' && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={openBulkModal}>
              <Layers className="w-4 h-4" />
              <span>Bulk Create Tags</span>
            </Button>
            <Button type="button" variant="pill" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              <span>New Tag</span>
            </Button>
          </div>
        )}
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-slate pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('tags')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === 'tags'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-card border border-border-slate text-on-surface hover:bg-surface-page'
          }`}
        >
          <Tags className="w-3.5 h-3.5" />
          <span>Global Tags ({allTags.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === 'assignments'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-card border border-border-slate text-on-surface hover:bg-surface-page'
          }`}
        >
          <FolderTree className="w-3.5 h-3.5" />
          <span>Category Tag Assignments ({platformCategories.length})</span>
        </button>
      </div>

      {/* TAB 1: GLOBAL PRODUCT TAGS */}
      {activeTab === 'tags' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tag name or slug..."
              className="sm:max-w-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ProductTagStatus | '')
              }
              aria-label="Filter product tags by status"
              className="h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Disabled</option>
              <option value="REMOVED">Removed</option>
            </select>
          </div>

          <DataTable
            data={displayedTags}
            columns={columns}
            keyExtractor={(row) => row.id}
            isLoading={tagsLoading}
            error={tagsError instanceof Error ? tagsError.message : null}
            onRetry={() => refetchTags()}
            emptyTitle="No product tags found"
            emptyDescription={
              search || statusFilter
                ? 'Try clearing your search query or status filter.'
                : 'Create global product tags to standardize attributes across platform categories.'
            }
          />
        </div>
      )}

      {/* TAB 2: CATEGORY & TAG ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="space-y-5">
          {categoriesError && (
            <ErrorState
              title="Unable to load platform categories"
              message={
                categoriesError instanceof Error
                  ? categoriesError.message
                  : 'Failed to load platform categories.'
              }
              onRetry={() => refetchCategories()}
            />
          )}

          {allTagsError && (
            <ErrorState
              title="Unable to load global product tags"
              message={
                allTagsError instanceof Error
                  ? allTagsError.message
                  : 'Failed to load global product tags.'
              }
              onRetry={() => refetchAllTags()}
            />
          )}

          {categoriesLoading ? (
            <div className="rounded-2xl border border-border-slate bg-surface-card p-6 animate-pulse space-y-4">
              <div className="h-5 w-52 rounded bg-surface-container" />
              <div className="h-11 w-full max-w-md rounded-lg bg-surface-container-low" />
            </div>
          ) : platformCategories.length === 0 ? (
            <EmptyState
              title="No platform categories available"
              description="Create at least one platform product category before configuring tag assignments."
            />
          ) : (
            <>
              {/* Category Selector & Save Bar */}
              <div className="rounded-2xl border border-border-slate bg-surface-card p-5 shadow-[var(--shadow-level-1)] space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div className="space-y-1.5 flex-1 max-w-xl">
                    <label
                      htmlFor="assignment-category-select"
                      className="text-xs font-semibold text-on-surface block"
                    >
                      Select Platform Category
                    </label>
                    <select
                      id="assignment-category-select"
                      value={effectiveCategoryId}
                      onChange={(e) => handleCategoryChangeRequest(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface focus:outline-none focus:border-primary-container"
                    >
                      {platformCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.parent?.name ? `${cat.parent.name} / ` : ''}
                          {cat.name}
                          {cat.status !== 'ACTIVE' ? ` (${cat.status})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedCategory && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                      <StatusBadge status={selectedCategory.status} />
                      <span className="font-mono">{selectedCategory.slug}</span>
                      <span aria-hidden="true">&bull;</span>
                      <span className="font-semibold text-on-surface tabular-nums">
                        {draftTagIds.length} / 100 assigned
                      </span>
                    </div>
                  )}
                </div>

                {selectedCategory && selectedCategory.status !== 'ACTIVE' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      This platform category is currently{' '}
                      <strong>{selectedCategory.status}</strong>. Assignments can still be prepared here.
                    </span>
                  </div>
                )}

                {nonActiveSelectedCount > 0 && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-status-danger shrink-0" />
                    <span>
                      {nonActiveSelectedCount} selected tag(s) are currently disabled or removed. Remove non-active tags before saving to avoid invalid assignments.
                    </span>
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-2 border-t border-border-slate flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    {assignmentDiff.hasUnsavedChanges ? (
                      <span className="font-semibold text-amber-800 inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>
                          Unsaved changes:{' '}
                          {assignmentDiff.addedIds.length > 0 &&
                            `+${assignmentDiff.addedIds.length} added`}
                          {assignmentDiff.addedIds.length > 0 &&
                            assignmentDiff.removedIds.length > 0 &&
                            ', '}
                          {assignmentDiff.removedIds.length > 0 &&
                            `-${assignmentDiff.removedIds.length} removed`}
                        </span>
                      </span>
                    ) : (
                      <span className="text-text-muted">
                        All tag assignments are synced with the backend.
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        !assignmentDiff.hasUnsavedChanges ||
                        mutations.updateCategoryAssignments.isPending
                      }
                      onClick={() => setDraftTagIds(serverAssignedIds)}
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Discard Changes</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive-outline"
                      size="sm"
                      disabled={
                        draftTagIds.length === 0 ||
                        mutations.updateCategoryAssignments.isPending
                      }
                      onClick={() => setDraftTagIds([])}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </Button>
                    <Button
                      type="button"
                      variant="pill"
                      size="sm"
                      disabled={
                        !assignmentDiff.hasUnsavedChanges ||
                        draftTagIds.length > 100 ||
                        mutations.updateCategoryAssignments.isPending
                      }
                      onClick={handleSaveAssignments}
                    >
                      {mutations.updateCategoryAssignments.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Save Changes</span>
                    </Button>
                  </div>
                </div>
              </div>

              {assignmentsError && (
                <ErrorState
                  title="Could not load category tag assignments"
                  message={
                    assignmentsError instanceof Error
                      ? assignmentsError.message
                      : 'Failed to retrieve assigned tags.'
                  }
                  onRetry={() => refetchAssignments()}
                />
              )}

              {/* Two-Panel Assignment Workspace */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Left Panel: Available Global Tags */}
                <div className="rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)] overflow-hidden">
                  <div className="p-4 border-b border-border-slate space-y-3 bg-surface-page/50">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display font-semibold text-base text-on-surface">
                        Available Global Tags
                      </h2>
                      <span className="text-xs text-text-muted tabular-nums">
                        {availableAssignmentTags.length} shown
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        type="search"
                        value={assignmentSearch}
                        onChange={(e) => setAssignmentSearch(e.target.value)}
                        placeholder="Filter available tags..."
                        className="h-10"
                      />
                      <select
                        value={assignmentStatusFilter}
                        onChange={(e) =>
                          setAssignmentStatusFilter(
                            e.target.value as ProductTagStatus | ''
                          )
                        }
                        aria-label="Filter available tags by status"
                        className="h-10 px-3 rounded-lg border border-border-slate bg-surface-card text-xs text-on-surface focus:outline-none focus:border-primary-container"
                      >
                        <option value="">All Statuses</option>
                        <option value="ACTIVE">Active Only</option>
                        <option value="DISABLED">Disabled</option>
                        <option value="REMOVED">Removed</option>
                      </select>
                    </div>
                  </div>

                  <div className="max-h-[460px] overflow-y-auto divide-y divide-border-slate">
                    {allTagsLoading ? (
                      <div className="p-6 space-y-3 animate-pulse">
                        <div className="h-10 rounded-lg bg-surface-container-low" />
                        <div className="h-10 rounded-lg bg-surface-container-low" />
                        <div className="h-10 rounded-lg bg-surface-container-low" />
                      </div>
                    ) : availableAssignmentTags.length === 0 ? (
                      <div className="p-8 text-center text-xs text-text-muted">
                        No global tags match your filter criteria.
                      </div>
                    ) : (
                      availableAssignmentTags.map((tag) => {
                        const isSelected = draftTagIds.includes(tag.id);
                        const isNonActive = tag.status !== 'ACTIVE';

                        return (
                          <div
                            key={tag.id}
                            className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-surface-page/60 transition-colors"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-on-surface truncate">
                                  {tag.name}
                                </span>
                                <StatusBadge status={tag.status} size="sm" />
                              </div>
                              <p className="text-[11px] font-mono text-text-subtle truncate">
                                {tag.slug}
                                {isNonActive && !isSelected && (
                                  <span className="text-rose-700 font-sans ml-2">
                                    &bull; Unavailable until activated
                                  </span>
                                )}
                              </p>
                            </div>

                            {isSelected ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => handleRemoveTagFromDraft(tag.id)}
                                className="shrink-0"
                              >
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Assigned</span>
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isNonActive || draftTagIds.length >= 100}
                                onClick={() => handleAddTagToDraft(tag)}
                                className="shrink-0"
                                title={
                                  isNonActive
                                    ? `Cannot assign ${tag.status} tag`
                                    : 'Add tag to category'
                                }
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add</span>
                              </Button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Panel: Selected Tags for Category */}
                <div className="rounded-2xl border border-border-slate bg-surface-card shadow-[var(--shadow-level-1)] overflow-hidden">
                  <div className="p-4 border-b border-border-slate flex items-center justify-between gap-2 bg-surface-page/50">
                    <div>
                      <h2 className="font-display font-semibold text-base text-on-surface">
                        Selected Category Tags
                      </h2>
                      <p className="text-xs text-text-muted mt-0.5">
                        {selectedCategory?.name || 'Selected category'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {(assignmentsLoading || assignmentsFetching) && (
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      )}
                      <span className="text-xs font-semibold text-on-surface tabular-nums">
                        {selectedAssignmentTags.length} / 100
                      </span>
                    </div>
                  </div>

                  <div className="max-h-[460px] overflow-y-auto divide-y divide-border-slate">
                    {assignmentsLoading ? (
                      <div className="p-6 space-y-3 animate-pulse">
                        <div className="h-10 rounded-lg bg-surface-container-low" />
                        <div className="h-10 rounded-lg bg-surface-container-low" />
                      </div>
                    ) : selectedAssignmentTags.length === 0 ? (
                      <div className="p-8 text-center space-y-1.5">
                        <p className="text-sm font-semibold text-on-surface">
                          No tags assigned
                        </p>
                        <p className="text-xs text-text-muted max-w-xs mx-auto">
                          {serverAssignedIds.length > 0
                            ? 'All existing tags were cleared in draft. Click Save Changes to persist empty assignments.'
                            : 'Select active tags from the Available Global Tags panel to assign them to this category.'}
                        </p>
                      </div>
                    ) : (
                      selectedAssignmentTags.map((tag) => {
                        const isNew = !serverAssignedIds.includes(tag.id);
                        const isNonActive = tag.status !== 'ACTIVE';

                        return (
                          <div
                            key={tag.id}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-on-surface truncate">
                                  {tag.name}
                                </span>
                                <StatusBadge status={tag.status} size="sm" />
                                {isNew && (
                                  <span className="text-[11px] font-semibold text-primary">
                                    Pending add
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-mono text-text-subtle truncate">
                                {tag.slug}
                                {isNonActive && (
                                  <span className="text-status-danger font-sans ml-2">
                                    &bull; Non-active tag
                                  </span>
                                )}
                              </p>
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveTagFromDraft(tag.id)}
                              aria-label={`Remove ${tag.name} from category`}
                              className="text-status-danger hover:text-status-danger shrink-0"
                            >
                              <X className="w-4 h-4" />
                              <span className="sr-only sm:not-sr-only">Remove</span>
                            </Button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Single Create / Edit Tag Modal */}
      {tagModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingTag ? 'Edit product tag' : 'Create product tag'}
          onClick={() => {
            if (!isSingleSaving) setTagModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-on-surface">
                  {editingTag ? 'Edit Product Tag' : 'Create Product Tag'}
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  {editingTag
                    ? 'Updating the tag name automatically regenerates its URL slug on the server.'
                    : 'Slug will be generated automatically from the tag name.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSingleSaving}
                onClick={() => setTagModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-text-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmitSingleTag)} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="single-tag-name"
                    className="text-xs font-semibold text-on-surface"
                  >
                    Tag Name *
                  </label>
                  <span className="text-[11px] text-text-muted tabular-nums">
                    {watchedTagName.trim().length} / 100
                  </span>
                </div>
                <Input
                  id="single-tag-name"
                  {...register('name')}
                  maxLength={100}
                  placeholder="e.g. Gaming, Organic, Wireless"
                />
                {errors.name && (
                  <p className="text-xs text-status-danger">{errors.name.message}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSingleSaving}
                  onClick={() => setTagModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="pill" disabled={isSingleSaving}>
                  {isSingleSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingTag ? 'Save Tag' : 'Create Tag'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Create Tags Modal */}
      {bulkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Bulk create product tags"
          onClick={() => {
            if (!mutations.createBulkTags.isPending) setBulkModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Bulk Create Product Tags
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Enter up to 100 tag names separated by commas or new lines. Duplicate names are automatically ignored.
                </p>
              </div>
              <button
                type="button"
                disabled={mutations.createBulkTags.isPending}
                onClick={() => setBulkModalOpen(false)}
                aria-label="Close bulk modal"
                className="p-1 text-text-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSubmitBulkTags} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="bulk-tags-input"
                    className="text-xs font-semibold text-on-surface"
                  >
                    Tag Names *
                  </label>
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      bulkParsed.validNames.length > 100
                        ? 'text-status-danger'
                        : 'text-text-muted'
                    }`}
                  >
                    {bulkParsed.validNames.length} / 100 tags ready
                  </span>
                </div>
                <textarea
                  id="bulk-tags-input"
                  value={bulkInput}
                  onChange={(e) => {
                    setBulkInput(e.target.value);
                    if (bulkError) setBulkError(null);
                  }}
                  rows={5}
                  placeholder={'Gaming\nBusiness\nStudent, Premium'}
                  className="w-full rounded-lg border border-border-slate bg-surface-card px-3 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                />
              </div>

              {bulkParsed.oversizedNames.length > 0 && (
                <p className="text-xs text-status-danger">
                  {bulkParsed.oversizedNames.length} tag(s) exceed the 100-character limit.
                </p>
              )}

              {bulkParsed.validNames.length > 0 && (
                <div className="rounded-xl border border-border-slate bg-surface-page p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                    Parsed Preview ({bulkParsed.validNames.length})
                  </p>
                  <div className="max-h-28 overflow-y-auto text-xs text-on-surface leading-relaxed">
                    {bulkParsed.validNames.join(' · ')}
                  </div>
                </div>
              )}

              {bulkError && (
                <p className="text-xs text-status-danger bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {bulkError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutations.createBulkTags.isPending}
                  onClick={() => setBulkModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="pill"
                  disabled={
                    mutations.createBulkTags.isPending ||
                    bulkParsed.validNames.length === 0 ||
                    bulkParsed.validNames.length > 100 ||
                    bulkParsed.oversizedNames.length > 0
                  }
                >
                  {mutations.createBulkTags.isPending && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    Create {bulkParsed.validNames.length || ''} Tag
                    {bulkParsed.validNames.length === 1 ? '' : 's'}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tag Status Change Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(statusConfirm)}
        onOpenChange={(open) => {
          if (!open) setStatusConfirm(null);
        }}
        title={
          statusConfirm?.nextStatus === 'REMOVED'
            ? 'Remove Product Tag?'
            : 'Disable Product Tag?'
        }
        description={
          statusConfirm?.nextStatus === 'REMOVED'
            ? `Marking "${statusConfirm?.tag.name || ''}" as REMOVED hides it from active tag workflows while preserving historical references.`
            : `Disabling "${statusConfirm?.tag.name || ''}" prevents it from being used in active assignments until re-activated.`
        }
        confirmLabel={
          statusConfirm?.nextStatus === 'REMOVED' ? 'Remove Tag' : 'Disable Tag'
        }
        variant="destructive"
        isLoading={mutations.updateTagStatus.isPending}
        onConfirm={handleConfirmStatusChange}
      />

      {/* Discard Unsaved Assignments Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingCategorySwitch)}
        onOpenChange={(open) => {
          if (!open) setPendingCategorySwitch(null);
        }}
        title="Discard Unsaved Tag Changes?"
        description="You have unsaved tag assignment changes for the current category. Switching categories will discard your draft edits."
        confirmLabel="Discard & Switch"
        variant="destructive"
        onConfirm={() => {
          if (pendingCategorySwitch) {
            setSelectedCategoryId(pendingCategorySwitch);
            setPendingCategorySwitch(null);
          }
        }}
      />

      {/* Single Tag Detail Slide-Over Drawer */}
      {detailSeed && activeDetail && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Product tag details drawer"
          onClick={() => setDetailSeed(null)}
        >
          <div
            className="w-full max-w-md bg-surface-card h-full overflow-y-auto shadow-[var(--shadow-level-3)] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-3 border-b border-border-slate pb-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display font-bold text-xl text-on-surface truncate">
                      {activeDetail.name}
                    </h2>
                    {(isDetailLoading || isDetailFetching) && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                    )}
                  </div>
                  <StatusBadge status={activeDetail.status} />
                  <p className="text-[11px] font-mono text-text-subtle break-all pt-1">
                    ID: {activeDetail.id}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailSeed(null)}
                  aria-label="Close product tag details"
                  className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-page cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailError && (
                <ErrorState
                  title="Could not refresh tag details"
                  message={
                    detailError instanceof Error
                      ? detailError.message
                      : 'Failed to retrieve product tag details.'
                  }
                  onRetry={() => refetchDetail()}
                />
              )}

              <div className="rounded-xl border border-border-slate bg-surface-page p-4 space-y-3 text-xs">
                <h3 className="font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-primary" />
                  <span>Tag Metadata</span>
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <span className="text-text-muted block">Display Name</span>
                    <span className="font-semibold text-on-surface mt-0.5 block text-sm">
                      {activeDetail.name}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Generated Slug</span>
                    <span className="font-mono font-medium text-on-surface mt-0.5 inline-flex items-center gap-1">
                      <Hash className="w-3 h-3 text-text-subtle" />
                      {activeDetail.slug}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-text-muted block">Created At</span>
                      <span className="font-medium text-on-surface mt-0.5 inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3 h-3 text-text-subtle" />
                        {activeDetail.created_at
                          ? formatDateTime(activeDetail.created_at)
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-muted block">Updated At</span>
                      <span className="font-medium text-on-surface mt-0.5 block tabular-nums">
                        {activeDetail.updated_at
                          ? formatDateTime(activeDetail.updated_at)
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-border-slate bg-surface-page flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openEditModal(activeDetail)}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Name</span>
              </Button>
              {renderTagStatusActions(activeDetail)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
