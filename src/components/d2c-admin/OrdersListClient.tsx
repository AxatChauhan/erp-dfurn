'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Download, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle, StatusBadge, formatRupeesFromPaise, type TriTone } from './AdminUIPrimitives';
import { ORDER_STATUS_LABELS, type D2cOrderStatus } from '@/lib/d2c/order-rules';
import { downloadCsvRows } from '@/lib/d2c/print-sheets';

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
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cName, setCName] = useState('');
  const [cMobile, setCMobile] = useState('');
  const [cCity, setCCity] = useState('Ahmedabad');
  const [cPin, setCPin] = useState('380015');
  const [cAddr, setCAddr] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('');
  const [installDate, setInstallDate] = useState('');

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === 'flagged' && !o.flag) return false;
      if (statusFilter !== 'all' && statusFilter !== 'flagged' && o.status !== statusFilter) return false;
      if (q && !`${o.id} ${o.mobile} ${o.customerName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, statusFilter, deferredSearch]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: cName,
          mobile: cMobile,
          city: cCity,
          pincode: cPin,
          addressLine1: cAddr,
          itemTitle,
          qty: Number(itemQty || 1),
          unitInr: Number(itemPrice || 0),
          installDate: installDate || null,
          markPaid: true,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'Could not create order.');
        return;
      }
      toast.success(`Created Showroom Order ${d.order.id}`);
      setOrders((prev) => [d.order, ...prev]);
      setCreateOpen(false);
      router.push(`/d2c/orders/${encodeURIComponent(d.order.id)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="D2C Orders"
        subtitle="Every order placed on /showcase or Showroom Assisted desk, newest first."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                downloadCsvRows(
                  'dfurn-d2c-orders.csv',
                  ['Order ID', 'Customer', 'Mobile', 'Placed Date', 'Install Date', 'Status', 'Total INR', 'Paid INR'],
                  filtered.map((o) => [
                    o.id,
                    o.customerName,
                    o.mobile,
                    new Date(o.placedAt).toLocaleDateString('en-IN'),
                    o.installDate || '',
                    o.status,
                    Math.round((o.totalPaise || 0) / 100),
                    Math.round((o.paidPaise || 0) / 100),
                  ])
                )
              }
              className="h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Showroom Order</span>
            </button>
          </div>
        }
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

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setCreateOpen(false)}>
          <form onSubmit={handleCreateOrder} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h2 className="text-[17px] font-bold">New Showroom / Assisted Order</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Customer Name *" className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
              <input value={cMobile} onChange={(e) => setCMobile(e.target.value)} placeholder="10-digit Mobile *" className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            </div>
            <input value={cAddr} onChange={(e) => setCAddr(e.target.value)} placeholder="Delivery Address Line *" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            <div className="grid grid-cols-2 gap-2.5">
              <input value={cCity} onChange={(e) => setCCity(e.target.value)} placeholder="City" className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              <input value={cPin} onChange={(e) => setCPin(e.target.value)} placeholder="Pincode" className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
            </div>
            <input value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} placeholder="Furniture Item / SKU *" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            <div className="grid grid-cols-3 gap-2.5">
              <input type="number" min={1} value={itemQty} onChange={(e) => setItemQty(e.target.value)} placeholder="Qty" className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
              <input type="number" min={1} value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} placeholder="Unit ₹ *" className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
              <input type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} className="h-10 px-2.5 rounded-lg border border-[#D8D3CB] text-[12px]" />
            </div>
            <p className="text-[11px] text-[#6B7280]">Automatically generates GST receipt, syncs an ERP Job Order, and creates a Delivery OTP assignment.</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Create &amp; Confirm</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
