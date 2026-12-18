"use client";

import React from "react";
import { SuperAdminLayout } from "@/components/admin/SuperAdminLayout";
import { AdminShippingCompaniesManager } from "@/components/admin/AdminShippingCompaniesManager";

export default function AdminShippingCompaniesPage() {
  return (
    <SuperAdminLayout
      title="Shipping Companies"
      subtitle="Manage logistics carriers, delivery charges, logos, and default carrier assignment"
    >
      <AdminShippingCompaniesManager />
    </SuperAdminLayout>
  );
}
