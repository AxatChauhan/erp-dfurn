'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { AlertTriangle, FileText, Loader2, Plus, RefreshCw, Search, Wrench, X } from 'lucide-react';
import { toast } from 'sonner';
import { ORDER_STATUS_LABELS, getNextOrderStatus, type D2cOrderStatus } from '@/lib/d2c/order-rules';
import { formatRupeesFromPaise } from '@/lib/d2c/format';

const BUCKETS = ['all', 'awaiting_payment', 'confirmed', 'in_production', 'ready_to_ship', 'out_for_installation', 'installed', 'flagged'] as const;

export default function MobileOrdersClient({
  initialOrders,
  canEdit,
  canRefund,
  isSuperAdmin,
}: {
  initialOrders: any[];
  canEdit: boolean;
  canRefund: boolean;
  isSuperAdmin: boolean;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [bucket, setBucket] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selected, setSelected] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const [flagNote, setFlagNote] = useState('');
  const [noteText, setNoteText] = useState('');
  const [refundInr, setRefundInr] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cMobile, setCMobile] = useState('');
  const [cAddr, setCAddr] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('');
  const [installDate, setInstallDate] = useState('');

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/orders', { cache: 'no-store' });
    const data = await res.json();
    const list = data.rows || data.orders;
    if (data.ok && Array.isArray(list)) {
      setOrders(list);
    }
    if (selected) {
      const detRes = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}`, { cache: 'no-store' });
      const det = await detRes.json();
      if (det.ok) setSelected(det.order);
    }
  };

  const openOrder = async (o: any) => {
    setSelected(o);
    setRefundInr(String(Math.round(Math.max(0, (o.paidPaise || 0) - (o.refundedPaise || 0)) / 100)));
    const detRes = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(o.id)}`, { cache: 'no-store' }).catch(() => null);
    if (detRes?.ok) {
      const det = await detRes.json();
      if (det.ok) setSelected(det.order);
    }
  };

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (bucket === 'flagged' && !o.flag) return false;
      if (bucket !== 'all' && bucket !== 'flagged' && o.status !== bucket) return false;
      if (q && !`${o.id} ${o.customerName} ${o.mobile}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, bucket, deferredSearch]);

  const moveNext = async () => {
    if (!selected) return;
    const next = getNextOrderStatus(selected.status);
    if (!next) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'move_status', toStatus: next }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Failed to update status.');
      else {
        toast.success(`Moved to ${ORDER_STATUS_LABELS[next]}.`);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const clearFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_checked', note: flagNote }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Failed to clear flag.');
      else {
        setFlagNote('');
        toast.success('Flag cleared.');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const syncJob = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}/sync-job`, { method: 'POST' });
      if (res.ok) {
        toast.success('Synced to ERP JobOrder.');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_note', text: noteText }),
      });
      if (res.ok) {
        setNoteText('');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const issueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      const refundable = Math.max(0, selected.paidPaise - selected.refundedPaise);
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: Number(refundInr),
          reason: refundReason,
          cancelOrder: Number(refundInr) * 100 >= refundable,
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Refund failed.');
      else {
        setRefundReason('');
        toast.success('Refund issued & Credit Note generated.');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF7700]" />
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, name, mobile..."
            className="w-full pl-9 pr-4 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs"
          />
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-3.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {BUCKETS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBucket(b)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
              bucket === b ? 'bg-black text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {b === 'all' ? 'All' : b === 'flagged' ? 'Flagged' : ORDER_STATUS_LABELS[b as D2cOrderStatus] || b}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.map((o) => (
          <div
            key={o.id}
            onClick={() => openOrder(o)}
            className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs space-y-1.5 cursor-pointer hover:border-black"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-gray-500">{o.id} · {o.mobile}</div>
                <div className="text-sm font-bold text-black">{o.customerName}</div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                o.status === 'installed' ? 'bg-emerald-50 text-[#27AE60] border-emerald-200' :
                o.status === 'cancelled' || o.flag ? 'bg-red-50 text-[#E74C3C] border-red-200' :
                'bg-orange-50 text-[#FF7700] border-orange-200'
              }`}>
                {o.flag ? `Flag: ${o.flag}` : ORDER_STATUS_LABELS[o.status as D2cOrderStatus] || o.status}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-gray-600 pt-1">
              <span>{o.installDate ? `Install ${o.installDate}` : 'Slot not set'}</span>
              <span className="font-bold text-black">{formatRupeesFromPaise(o.totalPaise)}</span>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-500 border border-gray-200">
            No orders match this filter.
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setSelected(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-t-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between pb-2 border-b border-gray-100">
              <div>
                <div className="text-[11px] font-mono text-gray-500">{selected.id} · {selected.mobile}</div>
                <h3 className="text-base font-bold text-black">{selected.customerName}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1"><X className="w-5 h-5" /></button>
            </div>

            {selected.flag && canEdit && (
              <form onSubmit={clearFlag} className="bg-red-50 border border-red-200 rounded-2xl p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#E74C3C]">
                  <AlertTriangle className="w-4 h-4" /> Flagged: {selected.flag}
                </div>
                <input value={flagNote} onChange={(e) => setFlagNote(e.target.value)} placeholder="Verification note..." className="w-full h-9 px-3 rounded-xl border border-red-200 bg-white text-xs" required />
                <button type="submit" className="w-full py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Mark Checked</button>
              </form>
            )}

            {canEdit && (
              <div className="flex flex-wrap gap-2">
                {getNextOrderStatus(selected.status) && !selected.flag && (
                  <button
                    type="button"
                    onClick={moveNext}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer"
                  >
                    Move to {ORDER_STATUS_LABELS[getNextOrderStatus(selected.status)!]}
                  </button>
                )}
                {!selected.erpJobOrderId && selected.status !== 'awaiting_payment' && selected.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={syncJob}
                    className="py-2.5 px-3 rounded-xl border border-black text-black text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" /> Sync ERP Job
                  </button>
                )}
              </div>
            )}

            <div className="bg-[#FAF8F5] rounded-2xl p-3 border border-gray-200 space-y-1.5 text-xs">
              {(selected.lines || []).map((l: any) => (
                <div key={l.id} className="flex justify-between gap-2">
                  <span>{l.qty}x {l.title} ({l.sizeLabel})</span>
                  <span className="font-bold">{formatRupeesFromPaise(l.linePaise)}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-gray-200 flex justify-between font-bold text-black">
                <span>Total (Paid {formatRupeesFromPaise(selected.paidPaise)})</span>
                <span>{formatRupeesFromPaise(selected.totalPaise)}</span>
              </div>
            </div>

            {selected.documents?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selected.documents.map((doc: any) => (
                  <a
                    key={doc.id}
                    href={`/api/d2c-admin/documents/${doc.id}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#FF7700]" />
                    {doc.kind.toUpperCase()} · {doc.number}
                  </a>
                ))}
              </div>
            )}

            {canEdit && (
              <form onSubmit={addNote} className="flex gap-2">
                <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal note..." className="flex-1 h-9 px-3 rounded-xl border border-gray-200 text-xs" />
                <button type="submit" className="h-9 px-3.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Save</button>
              </form>
            )}

            {canRefund && Math.max(0, selected.paidPaise - selected.refundedPaise) > 0 && (
              <form onSubmit={issueRefund} className="bg-red-50 border border-red-200 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-bold text-[#E74C3C] flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5" /> Issue Refund ({isSuperAdmin ? 'Unlimited' : 'Up to ₹5,000'})
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" value={refundInr} onChange={(e) => setRefundInr(e.target.value)} placeholder="Amount ₹" className="h-9 px-3 rounded-xl border border-red-200 bg-white text-xs" required />
                  <input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Reason *" className="h-9 px-3 rounded-xl border border-red-200 bg-white text-xs" required />
                </div>
                <button type="submit" className="w-full py-2 rounded-xl bg-[#E74C3C] text-white text-xs font-bold cursor-pointer">
                  Confirm Refund
                </button>
              </form>
            )}

            {isSuperAdmin && selected.status !== 'cancelled' && selected.status !== 'installed' && (
              <button
                type="button"
                onClick={async () => {
                  const reason = window.prompt('Cancel order reason?');
                  if (!reason) return;
                  setBusy(true);
                  try {
                    const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(selected.id)}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'cancel_order', reason }),
                    });
                    if (res.ok) {
                      toast.success(`Cancelled ${selected.id}`);
                      await reload();
                    }
                  } finally {
                    setBusy(false);
                  }
                }}
                className="w-full py-2.5 rounded-xl border border-red-200 text-[#E74C3C] text-xs font-bold cursor-pointer"
              >
                Cancel Order &amp; Release Stock
              </button>
            )}
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const res = await fetch('/api/d2c-admin/orders', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    customerName: cName,
                    mobile: cMobile,
                    addressLine1: cAddr,
                    itemTitle,
                    qty: Number(itemQty || 1),
                    unitInr: Number(itemPrice || 0),
                    installDate: installDate || null,
                    markPaid: true,
                  }),
                });
                const d = await res.json();
                if (!res.ok) toast.error(d.error || 'Could not create order.');
                else {
                  toast.success(`Created Order ${d.order.id}`);
                  setOrders((prev) => [d.order, ...prev]);
                  setCreateOpen(false);
                  setCName('');
                  setCMobile('');
                  setCAddr('');
                  setItemTitle('');
                  setItemPrice('');
                }
              } finally {
                setBusy(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">New Showroom Order</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Customer Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={cMobile} onChange={(e) => setCMobile(e.target.value)} placeholder="10-digit Mobile *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={cAddr} onChange={(e) => setCAddr(e.target.value)} placeholder="Delivery Address *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} placeholder="Item Title / SKU *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <div className="grid grid-cols-3 gap-2">
              <input type="number" min={1} value={itemQty} onChange={(e) => setItemQty(e.target.value)} placeholder="Qty" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              <input type="number" min={1} value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} placeholder="Unit ₹ *" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              <input type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} className="h-10 px-2 rounded-xl border border-gray-200 text-xs" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Create &amp; Confirm Order</button>
          </form>
        </div>
      )}
    </div>
  );
}
