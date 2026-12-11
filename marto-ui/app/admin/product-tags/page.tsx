'use client';

import React, { Suspense } from 'react';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import { AdminProductTagsManager } from '@/components/admin/AdminProductTagsManager';

export default function AdminProductTagsPage() {
  return (
    <SuperAdminLayout
      title="Product Tags"
      subtitle="Global tag taxonomy and category tag assignments"
    >
      <Suspense
        fallback={
          <div className="rounded-2xl border border-border-slate bg-surface-card p-6 animate-pulse space-y-4">
            <div className="h-6 w-56 rounded bg-surface-container" />
            <div className="h-40 w-full rounded-xl bg-surface-container-low" />
          </div>
        }
      >
        <AdminProductTagsManager />
      </Suspense>
    </SuperAdminLayout>
  );
}
