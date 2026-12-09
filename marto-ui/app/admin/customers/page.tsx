'use client';

import React from 'react';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import { AdminCustomersManager } from '@/components/admin/AdminCustomersManager';

export default function AdminCustomersPage() {
  return (
    <SuperAdminLayout
      title="Customer Management"
      subtitle="Govern customer accounts, manage statuses, inspect profiles, and moderate avatars"
    >
      <AdminCustomersManager />
    </SuperAdminLayout>
  );
}
