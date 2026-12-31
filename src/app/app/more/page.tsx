import { connection } from 'next/server';
import Link from 'next/link';
import {
  Boxes,
  Building2,
  CalendarCheck,
  ClipboardList,
  FileText,
  Home,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Target,
  Truck,
  Wrench,
} from 'lucide-react';
import { requireMobileAppPageAccess, hasAnyPermission, hasPermission } from '@/lib/rbac/server-access';

export const instant = false;

export default async function MobileMoreModulesPage() {
  await connection();
  const { session, permissions: p, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  const groups = [
    {
      title: 'Delivery & Fulfillment',
      items: [
        { href: '/app', label: 'Command Center', desc: 'Live KPIs and action alerts', icon: Home, show: true },
        { href: '/app/delivery', label: 'Delivery & Installation', desc: 'Crew dispatch, OTP handover, checklist, site photos', icon: Truck, show: hasAnyPermission(p, ['d2c.view', 'd2c.logistics', 'd2c.orders']) },
        { href: '/app/orders', label: 'D2C Orders & Refunds', desc: 'Advance status, clear flags, GST docs, refunds', icon: ShoppingBag, show: hasAnyPermission(p, ['d2c.view', 'd2c.orders']) },
        { href: '/app/jobs', label: 'Production Job Orders', desc: 'BOM, procurement, workshop floor stages', icon: Wrench, show: hasAnyPermission(p, ['jobOrders.view', 'd2c.orders']) },
      ],
    },
    {
      title: 'Sales & CRM',
      items: [
        { href: '/app/leads', label: 'Lead Engine', desc: 'Call queue, stage updates, convert to enquiry', icon: Target, show: hasPermission(p, 'leads.view') },
        { href: '/app/enquiries', label: 'Enquiries', desc: 'Create, qualify, log visits, mark lost, PDF', icon: ClipboardList, show: hasPermission(p, 'enquiries.view') },
        { href: '/app/quotations', label: 'Quotations', desc: 'Create, verify, approve, send, convert, PDF', icon: FileText, show: hasPermission(p, 'quotations.view') },
        { href: '/app/clients', label: 'Clients Directory', desc: 'B2B & B2C profiles, GSTIN, contacts, CRUD', icon: Building2, show: hasPermission(p, 'clients.view') },
      ],
    },
    {
      title: 'Factory, Catalog & Admin',
      items: [
        { href: '/app/inventory', label: 'Raw & FG Inventory', desc: 'Stock inward, consumption, BOM shortages', icon: Boxes, show: hasAnyPermission(p, ['inventory.view', 'd2c.view', 'd2c.inventory']) },
        { href: '/app/products', label: 'Products & Pricing', desc: 'Verify prices, toggle pause/live, specs', icon: Package, show: hasAnyPermission(p, ['products.catalogue', 'd2c.catalog', 'd2c.view']) },
        { href: '/app/hrm', label: 'HRM & Attendance', desc: 'Daily 1-tap attendance & employee directory', icon: CalendarCheck, show: hasAnyPermission(p, ['hrm.attendance', 'hrm.employees']) },
        { href: '/app/d2c', label: 'D2C Storefront Admin', desc: 'Store config, coupons, sets, reviews, support, analytics', icon: Store, show: hasAnyPermission(p, ['d2c.view', 'd2c.analytics', 'd2c.coupons', 'd2c.sets', 'd2c.promotions', 'd2c.support', 'd2c.cms']) },
        { href: '/app/users', label: 'Users & Permissions', desc: 'Create users, reset passwords, RBAC controls', icon: ShieldCheck, show: session.role === 'SUPER_ADMIN' },
      ],
    },
  ];

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const visible = g.items.filter((i) => i.show);
        if (visible.length === 0) return null;
        return (
          <section key={g.title} className="space-y-2">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-500 px-1">
              {g.title}
            </h2>
            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
              {visible.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="p-3.5 flex items-center gap-3 hover:bg-[#FAF8F5] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-gray-200 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-black" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-bold text-black">{item.label}</div>
                      <div className="text-[11px] text-gray-500 truncate">{item.desc}</div>
                    </div>
                    <span className="text-gray-400 text-sm">→</span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
