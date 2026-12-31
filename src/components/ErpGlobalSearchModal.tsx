'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, Search, X } from 'lucide-react';
import { hasAnyPermission, type PermissionMap } from '@/lib/rbac/permissions';

interface SearchRow {
  kind: string;
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  desktopHref: string;
  appHref: string;
}

interface ShortcutItem {
  label: string;
  href: string;
  tag: string;
  permKeys?: string[];
}

const APP_SHORTCUTS: ShortcutItem[] = [
  { label: 'Command Center', href: '/app', tag: 'Home' },
  { label: 'Delivery & Installation Hub', href: '/app/delivery', tag: 'Field', permKeys: ['d2c.view', 'd2c.logistics', 'd2c.orders'] },
  { label: 'D2C Orders & Refunds', href: '/app/orders', tag: 'Orders', permKeys: ['d2c.view', 'd2c.orders'] },
  { label: 'Production Job Orders', href: '/app/jobs', tag: 'Factory', permKeys: ['jobOrders.view', 'd2c.orders'] },
  { label: 'Enquiries Pipeline', href: '/app/enquiries', tag: 'CRM', permKeys: ['enquiries.view'] },
  { label: 'Quotations & Approvals', href: '/app/quotations', tag: 'Quotes', permKeys: ['quotations.view'] },
  { label: 'Clients Directory', href: '/app/clients', tag: 'CRM', permKeys: ['clients.view'] },
  { label: 'Lead Engine Queue', href: '/app/leads', tag: 'Sales', permKeys: ['leads.view'] },
  { label: 'Raw & FG Inventory', href: '/app/inventory', tag: 'Stock', permKeys: ['inventory.view', 'd2c.view', 'd2c.inventory'] },
  { label: 'Products & Pricing', href: '/app/products', tag: 'Catalog', permKeys: ['products.catalogue', 'd2c.catalog', 'd2c.view'] },
  { label: 'HRM & Attendance', href: '/app/hrm', tag: 'HR', permKeys: ['hrm.attendance', 'hrm.employees'] },
  { label: 'Storefront Admin & Config', href: '/app/d2c', tag: 'D2C', permKeys: ['d2c.view', 'd2c.analytics', 'd2c.coupons', 'd2c.sets', 'd2c.promotions', 'd2c.support', 'd2c.cms'] },
  { label: 'Users & Permissions', href: '/app/users', tag: 'Admin', permKeys: ['users.manage'] },
];

const ERP_SHORTCUTS: ShortcutItem[] = [
  { label: 'Executive Dashboard', href: '/dashboard', tag: 'Home' },
  { label: 'Delivery & Install Board', href: '/d2c/logistics', tag: 'Field' },
  { label: 'Production Job Orders', href: '/job-orders', tag: 'Factory' },
  { label: 'D2C Orders', href: '/d2c/orders', tag: 'D2C' },
  { label: 'Quotations Pipeline', href: '/quotations', tag: 'Quotes' },
  { label: 'Enquiries Pipeline', href: '/enquiries', tag: 'CRM' },
  { label: 'Lead Engine', href: '/lead-engine', tag: 'Sales' },
  { label: 'Raw Materials Inventory', href: '/inventory', tag: 'Stock' },
  { label: 'D2C Storefront CMS', href: '/d2c/cms', tag: 'CMS' },
  { label: 'Users & Permissions', href: '/users', tag: 'Admin' },
];

export default function ErpGlobalSearchModal({
  mode,
  open,
  onClose,
  permissions,
}: {
  mode: 'desktop' | 'app';
  open: boolean;
  onClose: () => void;
  permissions?: PermissionMap;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchRow[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/erp-search?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled && data.ok) {
          setResults(data.items || []);
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  if (!open) return null;

  const baseShortcuts = mode === 'app' ? APP_SHORTCUTS : ERP_SHORTCUTS;
  const shortcuts =
    mode === 'app' && permissions
      ? baseShortcuts.filter((s) => !s.permKeys || hasAnyPermission(permissions, s.permKeys))
      : baseShortcuts;
  const filteredShortcuts = query.trim()
    ? shortcuts.filter(
        (s) =>
          s.label.toLowerCase().includes(query.trim().toLowerCase()) ||
          s.tag.toLowerCase().includes(query.trim().toLowerCase())
      )
    : shortcuts.slice(0, 6);

  const navigateTo = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-[#D8D3CB] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-100 bg-[#FAF8F5]">
          <Search className="w-4 h-4 text-gray-500 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Search order ID, quotation, enquiry, client, lead, SKU..."
            className="flex-1 bg-transparent text-sm text-black placeholder:text-gray-400 focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 animate-spin text-[#FF7700]" />}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Search"
            className="p-1 rounded-lg text-gray-400 hover:text-black cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto divide-y divide-gray-100">
          {results.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Records
              </div>
              {results.map((r) => (
                <button
                  key={`${r.kind}-${r.id}`}
                  type="button"
                  onClick={() => navigateTo(mode === 'app' ? r.appHref : r.desktopHref)}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#FAF8F5] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-black text-white">
                        {r.kind}
                      </span>
                      <span className="text-[13px] font-bold text-black truncate">{r.title}</span>
                    </div>
                    <div className="text-[11px] text-gray-500 truncate mt-0.5">{r.subtitle}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                      {r.badge}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-400" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {query.trim().length >= 2 && !loading && results.length === 0 && (
            <div className="px-4 py-5 text-center text-xs text-gray-500">
              No matching records for &quot;{query.trim()}&quot;.
            </div>
          )}

          {filteredShortcuts.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Jump To Module
              </div>
              {filteredShortcuts.map((s) => (
                <button
                  key={s.href}
                  type="button"
                  onClick={() => navigateTo(s.href)}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#FAF8F5] flex items-center justify-between cursor-pointer"
                >
                  <span className="text-xs font-semibold text-black">{s.label}</span>
                  <span className="text-[10px] font-bold text-[#FF7700] uppercase">{s.tag}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
