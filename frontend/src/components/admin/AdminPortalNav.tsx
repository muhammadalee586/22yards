"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Calendar,
  BarChart3,
  Plus,
  LayoutDashboard,
  ChevronRight,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

interface AdminPortalNavProps {
  currentPageLabel?: string;
}

export default function AdminPortalNav({ currentPageLabel }: AdminPortalNavProps) {
  const pathname = usePathname();
  const { user } = useAuthStore();

  const isAdmin = user?.role === 'ADMIN';
  const portalName = isAdmin ? 'Super Admin Portal' : 'Owner Portal';
  const scopeBadge = isAdmin
    ? 'Super Admin Scope: Courts + Pro Shop'
    : 'Owner Scope: Your Venues Only';

  const tabs = [
    { href: '/admin', label: 'Overview', icon: Building2, exact: true },
    { href: '/admin/bookings', label: 'Bookings', icon: Calendar, exact: false },
    { href: '/admin/analytics', label: 'Analytics', icon: BarChart3, exact: false },
    { href: '/admin/courts/add', label: 'Add Court', icon: Plus, exact: false },
    ...(isAdmin ? [{ href: '/admin/shop', label: 'Pro Shop', icon: ShoppingBag, exact: false }] : []),
    { href: '/dashboard', label: 'Player View', icon: LayoutDashboard, exact: true },
  ];

  return (
    <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl p-3 sm:px-5 sm:py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      {/* Breadcrumb & Role Scope */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 font-extrabold text-studio-ink hover:text-turf-text transition-colors"
        >
          <ShieldCheck size={15} className="text-turf-text" aria-hidden="true" />
          <span>{portalName}</span>
        </Link>
        {currentPageLabel && (
          <>
            <ChevronRight size={14} className="text-studio-subtle" aria-hidden="true" />
            <span className="font-bold text-studio-secondary">{currentPageLabel}</span>
          </>
        )}
        <span className="ml-0 sm:ml-2 px-2.5 py-0.5 rounded-full bg-turf-lime/15 text-turf-text border border-turf-lime/35 text-[11px] font-bold">
          {scopeBadge}
        </span>
      </div>

      {/* Sub-Nav Tabs */}
      <nav aria-label="Management portal navigation" className="flex flex-wrap items-center gap-1.5">
        {tabs.map((tab) => {
          const active = tab.exact
            ? pathname === tab.href
            : pathname?.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                active
                  ? 'bg-turf-lime text-turf-ink font-extrabold shadow-sm'
                  : 'bg-studio-muted border border-studio-border text-studio-secondary hover:text-studio-ink hover:border-studio-border-strong'
              }`}
            >
              <Icon size={13} aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
