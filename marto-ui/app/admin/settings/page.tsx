"use client";

import React from "react";
import { SuperAdminLayout } from "@/components/admin/SuperAdminLayout";
import { PlatformSettingsManager } from "@/components/admin/PlatformSettingsManager";

export default function AdminSettingsPage() {
  return (
    <SuperAdminLayout
      title="Platform Settings"
      subtitle="Fixed marketplace platform fee configuration"
    >
      <PlatformSettingsManager />
    </SuperAdminLayout>
  );
}
