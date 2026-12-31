'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  Building2,
  CalendarCheck,
  ClipboardList,
  Download,
  FileText,
  Grid3X3,
  Package,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Target,
  Truck,
  Wrench,
} from 'lucide-react';
import { useMobileApp } from './MobileAppContext';

export default function MobileHomeClient({
  userName,
  userRole,
  stats,
  unreadAlerts,
}: {
  userName: string;
  userRole: string;
  stats: {
    openEnquiries: number;
    pendingApprovalQuotes: number;
    activeJobs: number;
    activeDeliveries: number;
    todayDeliveries: number;
    activeD2cOrders: number;
    rawMaterialsCount: number;
    todayAttendanceCount: number;
  };
  unreadAlerts: any[];
}) {
  const { can, canAny } = useMobileApp();
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const modules = [
    {
      href: '/app/delivery',
      label: 'Delivery & Install',
      sub: `${stats.todayDeliveries} today · ${stats.activeDeliveries} active`,
      icon: Truck,
      accent: 'bg-orange-50 text-[#FF7700]',
      show: canAny(['d2c.view', 'd2c.logistics', 'd2c.orders']),
    },
    {
      href: '/app/orders',
      label: 'D2C Orders',
      sub: `${stats.activeD2cOrders} orders`,
      icon: ShoppingBag,
      accent: 'bg-black text-white',
      show: canAny(['d2c.view', 'd2c.orders']),
    },
    {
      href: '/app/enquiries',
      label: 'Enquiries',
      sub: `${stats.openEnquiries} open`,
      icon: ClipboardList,
      accent: 'bg-orange-50 text-[#FF7700]',
      show: can('enquiries.view'),
    },
    {
      href: '/app/quotations',
      label: 'Quotations',
      sub: `${stats.pendingApprovalQuotes} awaiting action`,
      icon: FileText,
      accent: 'bg-amber-50 text-amber-700',
      show: can('quotations.view'),
    },
    {
      href: '/app/leads',
      label: 'Leads CRM',
      sub: 'Call & convert',
      icon: Target,
      accent: 'bg-emerald-50 text-[#27AE60]',
      show: can('leads.view'),
    },
    {
      href: '/app/clients',
      label: 'Clients',
      sub: 'B2B & B2C profiles',
      icon: Building2,
      accent: 'bg-blue-50 text-blue-700',
      show: can('clients.view'),
    },
    {
      href: '/app/jobs',
      label: 'Job Orders',
      sub: `${stats.activeJobs} active builds`,
      icon: Wrench,
      accent: 'bg-gray-100 text-black',
      show: canAny(['jobOrders.view', 'd2c.orders']),
    },
    {
      href: '/app/inventory',
      label: 'Inventory',
      sub: `${stats.rawMaterialsCount} raw materials`,
      icon: Boxes,
      accent: 'bg-purple-50 text-purple-700',
      show: canAny(['inventory.view', 'd2c.view', 'd2c.inventory']),
    },
    {
      href: '/app/products',
      label: 'Products & Pricing',
      sub: 'Catalog & checks',
      icon: Package,
      accent: 'bg-gray-100 text-black',
      show: canAny(['products.catalogue', 'd2c.catalog', 'd2c.view']),
    },
    {
      href: '/app/hrm',
      label: 'HRM & Attendance',
      sub: `${stats.todayAttendanceCount} punched in`,
      icon: CalendarCheck,
      accent: 'bg-indigo-50 text-indigo-700',
      show: canAny(['hrm.attendance', 'hrm.employees']),
    },
    {
      href: '/app/d2c',
      label: 'D2C Storefront Hub',
      sub: 'Coupons, sets, support',
      icon: Store,
      accent: 'bg-orange-50 text-[#FF7700]',
      show: canAny(['d2c.view', 'd2c.analytics', 'd2c.coupons', 'd2c.sets', 'd2c.promotions', 'd2c.support', 'd2c.cms']),
    },
    {
      href: '/app/users',
      label: 'Users & Access',
      sub: 'Roles & permissions',
      icon: ShieldCheck,
      accent: 'bg-black text-white',
      show: can('users.manage'),
    },
  ].filter((m) => m.show);

  const heroCandidates = [
    { href: '/app/delivery', label: 'Deliveries', icon: Truck, show: canAny(['d2c.view', 'd2c.logistics', 'd2c.orders']) },
    { href: '/app/orders', label: 'Orders', icon: ShoppingBag, show: canAny(['d2c.view', 'd2c.orders']) },
    { href: '/app/enquiries', label: 'Enquiries', icon: ClipboardList, show: can('enquiries.view') },
    { href: '/app/quotations', label: 'Quotes', icon: FileText, show: can('quotations.view') },
    { href: '/app/leads', label: 'Leads', icon: Target, show: can('leads.view') },
    { href: '/app/inventory', label: 'Inventory', icon: Boxes, show: canAny(['inventory.view', 'd2c.view', 'd2c.inventory']) },
    { href: '/app/hrm', label: 'HRM', icon: CalendarCheck, show: canAny(['hrm.attendance', 'hrm.employees']) },
    { href: '/app/more', label: 'Modules', icon: Grid3X3, show: true },
  ];
  const heroCta = heroCandidates.find((c) => c.show) || heroCandidates[heroCandidates.length - 1];
  const HeroIcon = heroCta.icon;

  return (
    <div className="space-y-4">
      {/* Hero Banner */}
      <div className="bg-black text-white rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#FF7700]">
            D&apos;furn ERP Mobile · {userRole}
          </div>
          <h1 className="text-lg font-extrabold tracking-tight mt-0.5">
            Welcome, {userName}
          </h1>
          <p className="text-[11.5px] text-gray-300 mt-0.5">
            Full operations, delivery execution, approvals, and inventory control.
          </p>
        </div>
        <Link
          href={heroCta.href}
          className="shrink-0 h-10 px-3.5 rounded-xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <HeroIcon className="w-4 h-4" />
          <span>{heroCta.label}</span>
        </Link>
      </div>

      {installPrompt && (
        <button
          type="button"
          onClick={async () => {
            await installPrompt.prompt();
            setInstallPrompt(null);
          }}
          className="w-full py-2.5 px-4 rounded-2xl bg-[#FAF8F5] border border-black text-black text-xs font-bold flex items-center justify-between cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#FF7700]" />
            <span>Install D&apos;furn ERP on Home Screen</span>
          </span>
          <Download className="w-4 h-4" />
        </button>
      )}

      {/* Live Alerts */}
      {unreadAlerts.length > 0 && (
        <div className="bg-white rounded-2xl p-3.5 border border-orange-200 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF7700]">
            <AlertTriangle className="w-4 h-4" />
            <span>Action Alerts ({unreadAlerts.length})</span>
          </div>
          <div className="space-y-1.5">
            {unreadAlerts.slice(0, 3).map((a) => {
              const target = a.href?.startsWith('/d2c/logistics')
                ? '/app/delivery'
                : a.href?.startsWith('/d2c/orders')
                  ? '/app/orders'
                  : a.href?.startsWith('/inventory')
                    ? '/app/inventory'
                    : a.href?.startsWith('/quotations')
                      ? '/app/quotations'
                      : a.href?.startsWith('/enquiries')
                        ? '/app/enquiries'
                        : '/app';
              return (
                <Link
                  key={a.id}
                  href={target}
                  className="block p-2.5 rounded-xl bg-[#FAF8F5] hover:bg-orange-50/40 transition-colors text-xs"
                >
                  <div className="font-bold text-black flex items-center justify-between gap-2">
                    <span className="truncate">{a.title}</span>
                    <span className="text-[#FF7700] shrink-0">→</span>
                  </div>
                  <div className="text-[11px] text-gray-600 line-clamp-2">{a.body}</div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Module Launcher Grid */}
      <div>
        <div className="flex items-center justify-between px-1 mb-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
            All ERP Modules ({modules.length})
          </h2>
          <Link href="/app/more" className="text-[11px] font-bold text-[#FF7700]">
            Directory →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.href}
                href={m.href}
                className="bg-white rounded-2xl p-3.5 border border-gray-200 hover:border-black transition-colors flex flex-col justify-between gap-2.5 shadow-2xs"
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${m.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[13px] font-bold text-black leading-tight">{m.label}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">{m.sub}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <Link
          href="/showcase"
          target="_blank"
          className="bg-white rounded-2xl p-3 border border-gray-200 text-xs font-bold text-black flex items-center justify-between"
        >
          <span>D2C Storefront</span>
          <span className="text-[#FF7700]">→</span>
        </Link>
        <Link
          href="/download-app"
          className="bg-white rounded-2xl p-3 border border-gray-200 text-xs font-bold text-black flex items-center justify-between"
        >
          <span>Android APK</span>
          <span className="text-[#27AE60]">↓</span>
        </Link>
      </div>
    </div>
  );
}
