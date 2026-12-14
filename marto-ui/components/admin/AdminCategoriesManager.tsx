'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Pencil, Trash2, Power, Loader2, Tags, Upload, X, Image as ImageIcon, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import {
  useAdminCategories,
  useAdminSellerCollections,
  useActiveShopCategories,
  useAdminCategoryMutations,
} from '@/hooks/queries/useMarketplaceQueries';
import { categoryFormSchema } from '@/lib/schemas';
import { Category, SellerCategory } from '@/types';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SafeImage } from '@/components/ui/SafeImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export function AdminCategoriesManager() {
  const [activeTab, setActiveTab] = useState<'product' | 'shop' | 'seller_collections'>('product');

  const { data: productCatsRes, isLoading: catsLoading, refetch: refetchCats } = useAdminCategories();
  const { data: shopCatsRes, isLoading: shopCatsLoading } = useActiveShopCategories();
  const { data: sellerColsRes, isLoading: colsLoading, refetch: refetchCols } = useAdminSellerCollections();
  const mutations = useAdminCategoryMutations();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'product' | 'shop'>('product');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'product' | 'seller_collection';
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    if (!selectedImageFile) {
      setPreviewObjectUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedImageFile);
    setPreviewObjectUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedImageFile]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: '', description: '', parent_id: '', sort_order: 0, image_url: '' },
  });

  const resetImageState = () => {
    setSelectedImageFile(null);
    setRemoveExistingImage(false);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingCat(null);
    resetImageState();
  };

  const openCreate = (mode: 'product' | 'shop') => {
    setModalMode(mode);
    setEditingCat(null);
    resetImageState();
    reset({ name: '', description: '', parent_id: '', sort_order: 0, image_url: '' });
    setModalOpen(true);
  };

  const openEditProductCat = (cat: Category) => {
    setModalMode('product');
    setEditingCat(cat);
    resetImageState();
    reset({
      name: cat.name,
      description: cat.description || '',
      parent_id: cat.parent_id || '',
      sort_order: cat.sort_order ?? 0,
      image_url: '',
    });
    setModalOpen(true);
  };

  const handleImageFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      const msg = 'Unsupported image format. Please choose a JPEG, PNG, or WebP file.';
      setImageError(msg);
      toast.error(msg);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const msg = 'Image exceeds the 5 MB maximum file size.';
      setImageError(msg);
      toast.error(msg);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    setImageError(null);
    setSelectedImageFile(file);
    setRemoveExistingImage(false);
  };

  const handleClearSelectedFile = () => {
    setSelectedImageFile(null);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleMarkRemoveExistingImage = () => {
    setSelectedImageFile(null);
    setRemoveExistingImage(true);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const onSubmit = async (values: CategoryFormValues) => {
    try {
      const cleanParentId = values.parent_id?.trim() ? values.parent_id.trim() : undefined;

      if (modalMode === 'shop') {
        await mutations.createShopCategory.mutateAsync({
          name: values.name,
          description: values.description?.trim() || undefined,
        });
        toast.success('Shop onboarding category created');
      } else if (editingCat) {
        await mutations.updateProductCategory.mutateAsync({
          id: editingCat.id,
          dto: {
            name: values.name,
            description: values.description?.trim() || undefined,
            parent_id: cleanParentId,
            sort_order: values.sort_order,
            ...(selectedImageFile
              ? { image: selectedImageFile }
              : removeExistingImage
              ? { remove_image: true }
              : {}),
          },
        });
        toast.success('Product category updated');
      } else {
        await mutations.createProductCategory.mutateAsync({
          name: values.name,
          description: values.description?.trim() || undefined,
          parent_id: cleanParentId,
          sort_order: values.sort_order,
          ...(selectedImageFile ? { image: selectedImageFile } : {}),
        });
        toast.success('Product category created');
      }
      closeModal();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save category.');
    }
  };

  const handleToggleProductCatStatus = async (cat: Category) => {
    const next = cat.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await mutations.updateProductCategoryStatus.mutateAsync({ id: cat.id, status: next });
      toast.success(`Category ${next.toLowerCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleToggleSellerColStatus = async (col: SellerCategory) => {
    const next = col.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await mutations.moderateSellerCollectionStatus.mutateAsync({ id: col.id, status: next });
      toast.success(`Seller collection ${next.toLowerCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to moderate collection.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'product') {
        await mutations.deleteProductCategory.mutateAsync(deleteTarget.id);
      } else {
        await mutations.deleteSellerCollection.mutateAsync(deleteTarget.id);
      }
      toast.success('Category deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const productCategories = productCatsRes?.data || [];
  const shopCategories = shopCatsRes?.data || [];
  const sellerCollections = sellerColsRes?.data || [];

  const productColumns: DataTableColumn<Category>[] = [
    {
      key: 'name',
      header: 'Category',
      render: (row) => {
        const thumbUrl = row.image_url || row.image || null;
        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-border-slate bg-surface-container-low shrink-0">
              <SafeImage
                key={thumbUrl || row.id}
                src={thumbUrl}
                alt={row.name}
                fill
                sizes="40px"
                className="object-cover"
                fallbackIcon={<ImageIcon className="w-4 h-4 text-text-muted opacity-50" />}
              />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-on-surface truncate">{row.name}</p>
              {row.description && (
                <p className="text-xs text-text-muted line-clamp-1">{row.description}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'sort_order',
      header: 'Order',
      render: (row) => <span className="tabular-nums text-text-muted">{row.sort_order ?? 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Link
            href={`/admin/product-tags?tab=assignments&categoryId=${encodeURIComponent(row.id)}`}
            title="Assign product tags to this category"
            className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-xs font-semibold text-primary hover:bg-surface-container-low transition-colors"
          >
            <Tags className="w-3.5 h-3.5" />
            <span>Tags</span>
          </Link>
          <Button type="button" variant="ghost" size="sm" onClick={() => openEditProductCat(row)}>
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => handleToggleProductCatStatus(row)}>
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget({ type: 'product', id: row.id, name: row.name })}
            className="text-status-danger hover:text-status-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const sellerColColumns: DataTableColumn<SellerCategory>[] = [
    {
      key: 'name',
      header: 'Collection',
      render: (row) => (
        <div>
          <p className="font-semibold text-on-surface">{row.name}</p>
          <p className="text-xs text-text-muted">{row.shop?.name || 'Merchant Shop'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Moderation',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={() => handleToggleSellerColStatus(row)}>
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setDeleteTarget({ type: 'seller_collection', id: row.id, name: row.name })
            }
            className="text-status-danger hover:text-status-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-on-surface">
            Marketplace Taxonomy Governance
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            Manage platform-wide product categories, merchant onboarding types, and seller collections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/product-tags"
            className="inline-flex items-center gap-1.5 h-11 px-4 rounded-lg border border-border-slate bg-surface-card text-sm font-semibold text-on-surface hover:bg-surface-page transition-colors"
          >
            <Tags className="w-4 h-4 text-primary" />
            <span>Product Tags</span>
          </Link>
          {activeTab === 'shop' ? (
            <Button type="button" variant="pill" onClick={() => openCreate('shop')}>
              <Plus className="w-4 h-4" />
              <span>New Shop Category</span>
            </Button>
          ) : activeTab === 'product' ? (
            <Button type="button" variant="pill" onClick={() => openCreate('product')}>
              <Plus className="w-4 h-4" />
              <span>New Product Category</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-slate pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('product')}
          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            activeTab === 'product'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-card border border-border-slate text-on-surface'
          }`}
        >
          Platform Product Categories ({productCategories.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('shop')}
          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            activeTab === 'shop'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-card border border-border-slate text-on-surface'
          }`}
        >
          Shop Onboarding Categories ({shopCategories.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('seller_collections')}
          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            activeTab === 'seller_collections'
              ? 'bg-primary-container text-on-primary'
              : 'bg-surface-card border border-border-slate text-on-surface'
          }`}
        >
          Seller Collections Audit ({sellerCollections.length})
        </button>
      </div>

      {activeTab === 'product' && (
        <DataTable
          data={productCategories}
          columns={productColumns}
          keyExtractor={(row) => row.id}
          isLoading={catsLoading}
          onRetry={() => refetchCats()}
          emptyTitle="No platform product categories"
          emptyDescription="Create global categories for sellers to classify their products."
        />
      )}

      {activeTab === 'shop' && (
        <DataTable
          data={shopCategories}
          columns={[
            {
              key: 'name',
              header: 'Shop Type',
              render: (row) => <span className="font-semibold text-on-surface">{row.name}</span>,
            },
            {
              key: 'description',
              header: 'Description',
              render: (row) => (
                <span className="text-sm text-text-muted">{row.description || '—'}</span>
              ),
            },
          ]}
          keyExtractor={(row) => row.id}
          isLoading={shopCatsLoading}
          emptyTitle="No active shop categories"
          emptyDescription="Add categories shown during merchant onboarding."
        />
      )}

      {activeTab === 'seller_collections' && (
        <DataTable
          data={sellerCollections}
          columns={sellerColColumns}
          keyExtractor={(row) => row.id}
          isLoading={colsLoading}
          onRetry={() => refetchCols()}
          emptyTitle="No seller collections to moderate"
          emptyDescription="Custom shop collections created by merchants appear here."
        />
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-border-slate bg-surface-card p-6 shadow-[var(--shadow-level-3)] space-y-4">
            <h2 className="font-display font-bold text-lg text-on-surface">
              {modalMode === 'shop'
                ? 'New Shop Onboarding Category'
                : editingCat
                ? 'Edit Product Category'
                : 'Create Product Category'}
            </h2>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-on-surface">Name *</label>
                <Input {...register('name')} placeholder="Category name" />
                {errors.name && <p className="text-xs text-status-danger">{errors.name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-on-surface">Description</label>
                <textarea
                  {...register('description')}
                  rows={2}
                  className="w-full rounded-lg border border-border-slate bg-surface-card px-3 py-2 text-sm text-on-surface"
                />
              </div>

              {modalMode === 'product' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-on-surface">Parent Category</label>
                      <select
                        {...register('parent_id')}
                        className="w-full h-11 px-3 rounded-lg border border-border-slate bg-surface-card text-sm text-on-surface"
                      >
                        <option value="">Root Level</option>
                        {productCategories
                          .filter((c) => c.id !== editingCat?.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-on-surface">Sort Order</label>
                      <Input
                        type="number"
                        min={0}
                        {...register('sort_order', { valueAsNumber: true })}
                      />
                    </div>
                  </div>

                  {/* Category Image Upload */}
                  {(() => {
                    const existingImageUrl = editingCat?.image_url || editingCat?.image || null;
                    const activePreviewUrl =
                      previewObjectUrl || (!removeExistingImage ? existingImageUrl : null);

                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-on-surface">
                            Category Image (Optional)
                          </label>
                          <span className="text-[11px] text-text-muted">
                            JPEG, PNG, WebP · Max 5 MB
                          </span>
                        </div>

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleImageFileChange}
                          className="hidden"
                        />

                        {activePreviewUrl ? (
                          <div className="flex items-center gap-3 p-3 rounded-xl border border-border-slate bg-surface-page">
                            <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-border-slate bg-surface-container-low shrink-0">
                              <SafeImage
                                key={activePreviewUrl}
                                src={activePreviewUrl}
                                alt={editingCat?.name || 'Category preview'}
                                fill
                                sizes="64px"
                                className="object-cover"
                                fallbackIcon={
                                  <ImageIcon className="w-5 h-5 text-text-muted opacity-50" />
                                }
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              {selectedImageFile ? (
                                <div>
                                  <p className="text-xs font-semibold text-on-surface truncate">
                                    {selectedImageFile.name}
                                  </p>
                                  <p className="text-[11px] text-text-muted">
                                    {formatFileSize(selectedImageFile.size)} · Ready to upload
                                  </p>
                                </div>
                              ) : (
                                <div>
                                  <p className="text-xs font-semibold text-on-surface">
                                    Current category image
                                  </p>
                                  <p className="text-[11px] text-text-muted">
                                    Replace or remove this image before saving
                                  </p>
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="h-7 px-2.5 text-xs"
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>{selectedImageFile || existingImageUrl ? 'Replace' : 'Choose'}</span>
                                </Button>
                                {selectedImageFile ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearSelectedFile}
                                    className="h-7 px-2 text-xs text-text-muted hover:text-on-surface"
                                  >
                                    <X className="w-3 h-3" />
                                    <span>{existingImageUrl ? 'Keep Existing' : 'Clear'}</span>
                                  </Button>
                                ) : existingImageUrl ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleMarkRemoveExistingImage}
                                    className="h-7 px-2 text-xs text-status-danger hover:text-status-danger"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Remove</span>
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-border-slate bg-surface-page p-4 text-center space-y-2">
                            {removeExistingImage && existingImageUrl ? (
                              <>
                                <p className="text-xs font-medium text-status-danger">
                                  Existing image will be removed on save.
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="h-8 text-xs"
                                  >
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>Upload Replacement</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setRemoveExistingImage(false)}
                                    className="h-8 text-xs"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Undo Remove</span>
                                  </Button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="mx-auto w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-text-muted">
                                  <ImageIcon className="w-4 h-4" />
                                </div>
                                <div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="h-8 text-xs"
                                  >
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>Upload Image</span>
                                  </Button>
                                </div>
                              </>
                            )}
                          </div>
                        )}

                        {imageError && (
                          <p className="text-xs text-status-danger">{imageError}</p>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" variant="pill" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Category?"
        description={`Are you sure you want to remove "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={
          mutations.deleteProductCategory.isPending || mutations.deleteSellerCollection.isPending
        }
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
