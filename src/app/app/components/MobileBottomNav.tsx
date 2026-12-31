'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  Building2,
  CalendarCheck,
  ClipboardList,
  FileText,
  Grid3X3,
  Home,
  Package,
  ShoppingBag,
  Target,
  Truck,
} from 'lucide-react';
import { useMobileApp } from '../MobileAppContext';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { canAny } = useMobileApp();

  const middleCandidates = [
    { href: '/app/delivery', label: 'Delivery', icon: Truck, show: canAny(['d2c.view', 'd2c.logistics', 'd2c.orders']) },
    { href: '/app/enquiries', label: 'Enquiries', icon: ClipboardList, show: canAny(['enquiries.view']) },
    { href: '/app/quotations', label: 'Quotes', icon: FileText, show: canAny(['quotations.view']) },
    { href: '/app/leads', label: 'Leads', icon: Target, show: canAny(['leads.view']) },
    { href: '/app/inventory', label: 'Inventory', icon: Boxes, show: canAny(['inventory.view', 'd2c.view', 'd2c.inventory']) },
    { href: '/app/products', label: 'Products', icon: Package, show: canAny(['products.catalogue', 'd2c.catalog', 'd2c.view']) },
    { href: '/app/hrm', label: 'HRM', icon: CalendarCheck, show: canAny(['hrm.attendance', 'hrm.employees']) },
    { href: '/app/clients', label: 'Clients', icon: Building2, show: canAny(['clients.view']) },
    { href: '/app/orders', label: 'Orders', icon: ShoppingBag, show: canAny(['d2c.view', 'd2c.orders']) },
  ];

  const isHome = pathname === '/app';
  const middleTabs = middleCandidates
    .filter((t) => t.show)
    .slice(0, 3)
    .map((t) => ({
      href: t.href,
      label: t.label,
      icon: t.icon,
      active: pathname.startsWith(t.href),
    }));
  const isMore = !isHome && !middleTabs.some((t) => t.active);

  const tabs = [
    { href: '/app', label: 'Home', icon: Home, active: isHome },
    ...middleTabs,
    { href: '/app/more', label: 'Modules', icon: Grid3X3, active: isMore },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-[#FAF9F5]/95 backdrop-blur-md border-t border-gray-200 shadow-lg"
      style={{
        paddingBottom: 'calc(0.4rem + env(safe-area-inset-bottom, 0px))',
      }}
      aria-label="Mobile Bottom Navigation"
    >
      <div className="max-w-2xl mx-auto px-2 h-14 flex items-center justify-around relative">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 flex flex-col items-center justify-center py-1 rounded-xl transition-all ${
                tab.active
                  ? 'text-black font-bold'
                  : 'text-[#8B8778] hover:text-gray-900 font-medium'
              }`}
            >
              <div
                className={`p-1 rounded-lg transition-colors ${
                  tab.active ? 'bg-[#EAE8DF]' : 'bg-transparent'
                }`}
              >
                <Icon className={`w-5 h-5 ${tab.active ? 'text-black' : 'text-[#8B8778]'}`} />
              </div>
              <span className="text-[10.5px] tracking-tight mt-0.5">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
