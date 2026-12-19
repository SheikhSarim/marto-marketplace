'use client';

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { DashboardLayout, SELLER_NAV_ITEMS } from '@/components/dashboard';
import { useMyShop, useMyShopImageVersion } from '@/hooks/queries/useMarketplaceQueries';
import { ShopAvatar } from '@/components/ui/ShopMedia';

interface SellerPanelLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  onSearch?: (query: string) => void;
}

export function SellerPanelLayout({
  children,
  title = 'Seller Operations',
  subtitle = 'Storefront catalog, collections & fulfillment',
  activeTab,
  onTabChange,
  onSearch,
}: SellerPanelLayoutProps) {
  const { data: shopRes } = useMyShop();
  const imageVersion = useMyShopImageVersion();
  const shop = shopRes?.data;
  const shopName = shop?.name || 'Marto Merchant';
  const shopLogoUrl = shop?.logo_url || shop?.logoUrl || shop?.logo || null;

  return (
    <RoleGuard allowedRoles={['SELLER', 'SUPER_ADMIN']} loginPath="/seller/login">
      <DashboardLayout
        navItems={SELLER_NAV_ITEMS}
        activeTab={activeTab}
        onTabChange={onTabChange}
        title={title}
        subtitle={subtitle}
        brandTitle={shopName}
        brandSubtitle="Seller Console"
        brandHref="/seller/dashboard"
        brandIcon={
          <ShopAvatar
            src={shopLogoUrl}
            name={shopName}
            size="sm"
            cacheVersion={imageVersion}
            className="border-white/20 bg-surface-card"
          />
        }
        onSearch={onSearch}
      >
        {children}
      </DashboardLayout>
    </RoleGuard>
  );
}
