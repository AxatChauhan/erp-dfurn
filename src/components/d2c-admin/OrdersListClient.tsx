'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Search } from 'lucide-react';
import { D2cAdminHeader, PillToggle, StatusBadge, formatRupeesFromPaise, type TriTone } from './AdminUIPrimitives';
import { ORDER_STATUS_LABELS, type D2cOrderStatus } from '@/lib/d2c/order-rules';

const STATUS_TONE: Record<string, TriTone> = {
  awaiting_payment: 'orange',
  confirmed: 'orange',
  in_production: 'orange',
  ready_to_ship: 'orange',
  out_for_installation: 'orange',
  installed: 'green',
  cancelled: 'red',
};

export default function OrdersListClient({
  initialOrders,
  counts,
}: {
  initialOrders: any[];
  counts: Record<string, number>;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return initialOrders.filter((o) => {
      if (statusFilter === 'flagged' && !o.flag) return false;
      if (statusFilter !== 'all' && statusFilter !== 'flagged' && o.status !== statusFilter) return false;
      if (q && !`${o.id} ${o.mobile} ${o.customerName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [initialOrders, statusFilter, deferredSearch]);

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <D2cAdminHeader
        title="D2C Orders"
        subtitle="Every order placed on /showcase, newest first. Open any order to advance production, verify payment flags, issue GST invoices, or refund."
      />

      <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-3">
        <PillToggle
          options={[
            { value: 'all', label: `All (${counts.all || 0})` },
            { value: 'awaiting_payment', label: `Awaiting (${counts.awaiting_payment || 0})` },
            { value: 'confirmed', label: `Confirmed (${counts.confirmed || 0})` },
            { value: 'in_production', label: `In Production (${counts.in_production || 0})` },
            { value: 'out_for_installation', label: `Out for Install (${counts.out_for_installation || 0})` },
            { value: 'installed', label: `Installed (${counts.installed || 0})` },
            { value: 'flagged', label: `Flagged (${counts.flagged || 0})` },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />

        <div className="relative max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID (DFW-100001), mobile, or name..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D8D3CB] text-[13px]"
          />
        </div>
      </div>

      <div
        role="region"
        aria-label="D2C orders"
        tabIndex={0}
        className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto"
      >
        <div className="min-w-[700px]">
          <div className="px-5 py-3 bg-[#FAF8F5] border-b border-[#D8D3CB] grid grid-cols-12 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
          <div className="col-span-3">Order &amp; Customer</div>
          <div className="col-span-2">Placed</div>
          <div className="col-span-2">Install Slot</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2 text-right">Total / Paid</div>
          <div className="col-span-1 text-right">Open</div>
        </div>
        <div className="divide-y divide-[#F0ECE4] p-2">
          {filtered.map((o) => (
            <Link
              key={o.id}
              href={`/d2c/orders/${encodeURIComponent(o.id)}`}
              prefetch={true}
              className="grid grid-cols-12 items-center px-3 py-3 rounded-lg hover:bg-[#F7F5F0] transition-colors group"
            >
              <div className="col-span-3 min-w-0">
                <div className="text-[14px] font-bold text-[#000000] truncate">{o.customerName}</div>
                <div className="text-[11.5px] text-[#6B7280] truncate">
                  {o.id} · {o.mobile}
                </div>
              </div>
              <div className="col-span-2 text-[12.5px] text-[#333333]">
                {new Date(o.placedAt).toLocaleDateString('en-IN')}
              </div>
              <div className="col-span-2 text-[12px] text-[#6B7280]">
                {o.installDate ? `${o.installDate} · ${o.installTime || ''}` : 'Not set'}
              </div>
              <div className="col-span-2 flex flex-wrap gap-1">
                <StatusBadge
                  tone={STATUS_TONE[o.status] || 'neutral'}
                  label={ORDER_STATUS_LABELS[o.status as D2cOrderStatus] || o.status}
                />
                {o.flag && <StatusBadge tone="red" label={o.flag} />}
              </div>
              <div className="col-span-2 text-right">
                <div className="text-[13px] font-bold text-[#000000]">
                  {formatRupeesFromPaise(o.totalPaise)}
                </div>
                <div className="text-[11px] text-[#6B7280]">
                  Paid {formatRupeesFromPaise(o.paidPaise)}
                </div>
              </div>
              <div className="col-span-1 flex justify-end text-[#6B7280] group-hover:text-[#000000]">
                <ChevronRight size={17} />
              </div>
            </Link>
          ))}
          {filtered.length === 0 && (
            <div className="py-12 text-center text-[13px] text-[#6B7280]">
              No D2C orders match your current filter.
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
