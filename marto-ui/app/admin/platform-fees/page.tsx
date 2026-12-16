'use client';

import React from 'react';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import { PlatformFeeLedgerManager } from '@/components/admin/PlatformFeeLedgerManager';

export default function AdminPlatformFeesPage() {
  return (
    <SuperAdminLayout
      title="Platform Fee Ledger"
      subtitle="Read-only transaction fees across marketplace orders"
    >
      <PlatformFeeLedgerManager />
    </SuperAdminLayout>
  );
}
