'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Star,
  Phone,
  User,
  Building2,
  CheckCircle2,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  useCustomerAddresses,
  useCustomerAddress,
  useAddressMutations,
} from '@/hooks/queries/useMarketplaceQueries';
import { addressFormSchema } from '@/lib/schemas';
import { Address } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

type AddressFormValues = z.infer<typeof addressFormSchema>;

interface CustomerAddressBookProps {
  selectable?: boolean;
  selectedAddressId?: string | null;
  onSelectAddress?: (address: Address) => void;
}

function AddressBookSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
      {[1, 2].map((key) => (
        <div
          key={key}
          className="rounded-2xl border border-border-slate bg-surface-card p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-36 rounded bg-surface-container" />
            <div className="h-5 w-20 rounded-full bg-surface-container-low" />
          </div>
          <div className="h-4 w-5/6 rounded bg-surface-container-low" />
          <div className="h-4 w-1/2 rounded bg-surface-container-low" />
          <div className="pt-2 flex gap-2">
            <div className="h-8 w-24 rounded-full bg-surface-container-low" />
            <div className="h-8 w-20 rounded-full bg-surface-container-low" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CustomerAddressBook({
  selectable = false,
  selectedAddressId = null,
  onSelectAddress,
}: CustomerAddressBookProps) {
  const { data, isLoading, isError, error, refetch } = useCustomerAddresses(true);
  const { createAddress, updateAddress, deleteAddress, setDefaultAddress } =
    useAddressMutations();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<Address | null>(null);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);

  const addresses = data?.addresses || [];
  const defaultOrFirstId =
    addresses.find((a) => a.is_default)?.id || addresses[0]?.id || null;

  const {
    data: detailData,
    isLoading: isDetailLoading,
  } = useCustomerAddress(editingId || undefined, modalOpen && Boolean(editingId));

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      address_line: '',
      city: '',
      postal_code: '',
      is_default: false,
    },
  });

  const onSelectAddressRef = useRef(onSelectAddress);
  onSelectAddressRef.current = onSelectAddress;

  const addressesRef = useRef(addresses);
  addressesRef.current = addresses;

  // Auto-select default address in checkout selectable mode
  useEffect(() => {
    const currentAddresses = addressesRef.current;
    const selectFn = onSelectAddressRef.current;
    if (!selectable || !selectFn || currentAddresses.length === 0) return;

    const stillExists = selectedAddressId
      ? currentAddresses.some((a) => a.id === selectedAddressId)
      : false;
    if (!stillExists && defaultOrFirstId) {
      const target = currentAddresses.find((a) => a.id === defaultOrFirstId);
      if (target) {
        selectFn(target);
      }
    }
  }, [selectable, selectedAddressId, defaultOrFirstId]);

  const detailAddress = detailData?.address;
  const detailHydrateKey = detailAddress
    ? `${detailAddress.id}:${detailAddress.full_name}:${detailAddress.phone}:${detailAddress.address_line}:${detailAddress.city}:${detailAddress.postal_code || ''}:${detailAddress.is_default}`
    : '';

  // Hydrate edit modal with latest GET /addresses/:id response when available
  useEffect(() => {
    if (!modalOpen || !editingId || !detailAddress) return;
    reset({
      full_name: detailAddress.full_name,
      phone: detailAddress.phone,
      address_line: detailAddress.address_line,
      city: detailAddress.city,
      postal_code: detailAddress.postal_code || '',
      is_default: Boolean(detailAddress.is_default),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, editingId, detailHydrateKey, reset]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !createAddress.isPending && !updateAddress.isPending) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, createAddress.isPending, updateAddress.isPending]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormError(null);
    reset({
      full_name: '',
      phone: '',
      address_line: '',
      city: '',
      postal_code: '',
      is_default: addresses.length === 0,
    });
    setModalOpen(true);
  };

  const openEditModal = (addr: Address) => {
    setEditingId(addr.id);
    setFormError(null);
    reset({
      full_name: addr.full_name,
      phone: addr.phone,
      address_line: addr.address_line,
      city: addr.city,
      postal_code: addr.postal_code || '',
      is_default: Boolean(addr.is_default),
    });
    setModalOpen(true);
  };

  const isSaving = createAddress.isPending || updateAddress.isPending;

  const onSubmitForm = async (values: AddressFormValues) => {
    setFormError(null);
    try {
      const payload = {
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        address_line: values.address_line.trim(),
        city: values.city.trim(),
        ...(values.postal_code?.trim() ? { postal_code: values.postal_code.trim() } : {}),
        is_default: Boolean(values.is_default),
      };

      if (editingId) {
        const res = await updateAddress.mutateAsync({ id: editingId, dto: payload });
        toast.success('Address updated successfully.');
        if (selectable && onSelectAddress && res.address.id) {
          onSelectAddress(res.address);
        }
      } else {
        const res = await createAddress.mutateAsync(payload);
        toast.success('Address added to your address book.');
        if (selectable && onSelectAddress && res.address.id) {
          onSelectAddress(res.address);
        }
      }

      setModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to save shipping address.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  const handleSetDefault = async (addr: Address) => {
    setSettingDefaultId(addr.id);
    try {
      await setDefaultAddress.mutateAsync(addr.id);
      toast.success('Default delivery address updated.');
      if (selectable && onSelectAddress) {
        onSelectAddress({ ...addr, is_default: true });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update default address.';
      toast.error(msg);
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    try {
      await deleteAddress.mutateAsync(deletingTarget.id);
      toast.success('Address deleted.');
      setDeletingTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete address.';
      toast.error(msg);
    }
  };

  if (isLoading) {
    return <AddressBookSkeleton />;
  }

  if (isError) {
    return (
      <ErrorState
        title="Unable to load saved addresses"
        message={
          error instanceof Error
            ? error.message
            : 'Could not retrieve your saved shipping addresses from the Marto API.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display font-semibold text-lg text-on-surface">
            {selectable ? 'Select Delivery Address' : 'Saved Addresses'}
          </h2>
          <Badge variant="secondary" size="sm" className="tabular-nums">
            {addresses.length} {addresses.length === 1 ? 'address' : 'addresses'}
          </Badge>
        </div>

        <Button
          type="button"
          variant="pill"
          size="sm"
          onClick={openCreateModal}
          className="self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Address</span>
        </Button>
      </div>

      {addresses.length === 0 ? (
        <EmptyState
          icon={<MapPin className="w-7 h-7" />}
          title="No saved delivery addresses yet"
          description="Add a Pakistani shipping address for faster checkout. Your first saved address will automatically become your default."
          action={
            <Button type="button" variant="pill" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              <span>Add Your First Address</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.map((addr) => {
            const isSelected = selectable && selectedAddressId === addr.id;
            const isSettingThisDefault = settingDefaultId === addr.id;

            return (
              <div
                key={addr.id}
                onClick={
                  selectable && onSelectAddress ? () => onSelectAddress(addr) : undefined
                }
                className={`rounded-2xl border bg-surface-card p-5 shadow-[var(--shadow-level-1)] transition-all flex flex-col justify-between gap-4 ${
                  selectable ? 'cursor-pointer hover:border-primary/50' : ''
                } ${
                  isSelected
                    ? 'border-primary ring-2 ring-primary-container/25'
                    : 'border-border-slate'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-semibold text-base text-on-surface truncate">
                          {addr.full_name}
                        </h3>
                        {addr.is_default && (
                          <Badge variant="success" size="sm">
                            <Star className="w-3 h-3 fill-current" />
                            <span>Default</span>
                          </Badge>
                        )}
                      </div>
                    </div>

                    {selectable && isSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Selected</span>
                      </span>
                    )}
                  </div>

                  <div className="text-sm text-on-surface-variant space-y-1 leading-relaxed">
                    <p className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span>{addr.address_line}</span>
                    </p>
                    <p className="pl-6 text-xs text-text-muted">
                      {addr.city}
                      {addr.postal_code ? `, ${addr.postal_code}` : ''}
                    </p>
                    <p className="flex items-center gap-2 text-xs text-text-muted pt-0.5">
                      <Phone className="w-3.5 h-3.5 text-text-subtle shrink-0" />
                      <span className="font-mono">{addr.phone}</span>
                    </p>
                  </div>
                </div>

                <div
                  className="pt-3 border-t border-border-slate flex flex-wrap items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full h-8 px-3 text-xs"
                      onClick={() => openEditModal(addr)}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-full h-8 px-3 text-xs text-status-danger hover:text-status-danger hover:bg-rose-50"
                      onClick={() => setDeletingTarget(addr)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </Button>
                  </div>

                  {!addr.is_default && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isSettingThisDefault}
                      onClick={() => handleSetDefault(addr)}
                      className="rounded-full h-8 px-3 text-xs"
                    >
                      {isSettingThisDefault ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <>
                          <Star className="w-3.5 h-3.5" />
                          <span>Set as Default</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Address Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-midnight/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="address-modal-title"
          onClick={() => {
            if (!isSaving) setModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-surface-card border border-border-slate shadow-[var(--shadow-level-3)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-border-slate flex items-center justify-between gap-3">
              <div>
                <h3
                  id="address-modal-title"
                  className="font-display font-bold text-lg text-on-surface"
                >
                  {editingId ? 'Edit Shipping Address' : 'Add New Shipping Address'}
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  {editingId
                    ? 'Update recipient and delivery location details.'
                    : addresses.length === 0
                    ? 'Your first address is automatically set as your default delivery address.'
                    : 'Save a delivery address to your customer address book.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setModalOpen(false)}
                aria-label="Close address form"
                className="p-1.5 rounded-lg text-text-muted hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmitForm)} className="p-6 space-y-4">
              {editingId && isDetailLoading && (
                <div className="flex items-center gap-2 text-xs text-text-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>Syncing latest address details...</span>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="addr-full-name"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Recipient Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="addr-full-name"
                      type="text"
                      placeholder="e.g. Ali Khan"
                      className="pl-10"
                      {...register('full_name')}
                    />
                  </div>
                  {errors.full_name && (
                    <p className="text-xs text-status-danger mt-1">
                      {errors.full_name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="addr-phone"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="addr-phone"
                      type="tel"
                      placeholder="+923001234567"
                      className="pl-10"
                      {...register('phone')}
                    />
                  </div>
                  {errors.phone && (
                    <p className="text-xs text-status-danger mt-1">{errors.phone.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="addr-line"
                  className="block text-sm font-medium text-on-surface mb-1.5"
                >
                  Street Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="addr-line"
                    type="text"
                    placeholder="House 123, Street 5, DHA Phase 6"
                    className="pl-10"
                    {...register('address_line')}
                  />
                </div>
                {errors.address_line && (
                  <p className="text-xs text-status-danger mt-1">
                    {errors.address_line.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="addr-city"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    City
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="addr-city"
                      type="text"
                      placeholder="e.g. Karachi, Lahore, Islamabad"
                      className="pl-10"
                      {...register('city')}
                    />
                  </div>
                  {errors.city && (
                    <p className="text-xs text-status-danger mt-1">{errors.city.message}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="addr-postal"
                    className="block text-sm font-medium text-on-surface mb-1.5"
                  >
                    Postal Code <span className="text-xs text-text-muted">(Optional)</span>
                  </label>
                  <Input
                    id="addr-postal"
                    type="text"
                    placeholder="e.g. 75500"
                    {...register('postal_code')}
                  />
                  {errors.postal_code && (
                    <p className="text-xs text-status-danger mt-1">
                      {errors.postal_code.message}
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2.5 pt-1 text-sm text-on-surface cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-border-slate text-primary focus:ring-primary-container"
                  {...register('is_default')}
                />
                <span>Set as default delivery address</span>
              </label>

              <div className="pt-3 border-t border-border-slate flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => setModalOpen(false)}
                  className="rounded-full px-4"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="pill"
                  size="sm"
                  disabled={isSaving}
                  className="px-5"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingId ? 'Save Changes' : 'Save Address'}</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
        title="Delete Saved Address"
        description={
          deletingTarget
            ? `Are you sure you want to remove "${deletingTarget.full_name} — ${deletingTarget.address_line}, ${deletingTarget.city}" from your address book?`
            : ''
        }
        confirmLabel="Delete Address"
        variant="destructive"
        isLoading={deleteAddress.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
