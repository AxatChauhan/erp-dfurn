'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertTriangle, FileText, RefreshCw, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, StatusBadge, formatRupeesFromPaise } from './AdminUIPrimitives';
import { ORDER_STATUS_LABELS, getNextOrderStatus, type D2cOrderStatus } from '@/lib/d2c/order-rules';

export default function OrderDetailClient({
  initialOrder,
  canEdit,
  canRefund,
}: {
  initialOrder: any;
  canEdit: boolean;
  canRefund: boolean;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [saving, setSaving] = useState(false);
  const [flagNote, setFlagNote] = useState('');
  const [noteText, setNoteText] = useState('');
  const [refundInr, setRefundInr] = useState(
    String(Math.round(Math.max(0, order.paidPaise - order.refundedPaise) / 100))
  );
  const [refundReason, setRefundReason] = useState('');
  const [refundModal, setRefundModal] = useState(false);

  const nextStatus = getNextOrderStatus(order.status);
  const refundablePaise = Math.max(0, order.paidPaise - order.refundedPaise);

  const reload = async () => {
    const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}`);
    const data = await res.json();
    if (data.ok) setOrder(data.order);
  };

  const moveStatus = async () => {
    if (!nextStatus) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'move_status', toStatus: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not move order status.');
        return;
      }
      toast.success(`Moved to ${ORDER_STATUS_LABELS[nextStatus]}.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const markChecked = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_checked', note: flagNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not clear flag.');
        return;
      }
      setFlagNote('');
      toast.success('Flag cleared.');
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_note', text: noteText }),
      });
      if (res.ok) {
        setNoteText('');
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const syncJobOrder = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}/sync-job`, {
        method: 'POST',
      });
      if (res.ok) {
        toast.success('Synced to ERP JobOrder.');
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const issueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: Number(refundInr),
          reason: refundReason,
          cancelOrder: Number(refundInr) * 100 >= refundablePaise,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Refund failed.');
        return;
      }
      setRefundModal(false);
      toast.success('Refund issued & Credit Note generated.');
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const addr = (order.addressSnapshotJson || {}) as Record<string, string>;

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />

      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5DFD3]">
        <div className="space-y-1">
          <Link
            href="/d2c/orders"
            prefetch={true}
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#6B7280] hover:text-[#000000]"
          >
            <ArrowLeft size={14} />
            <span>Back to D2C Orders</span>
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-[22px] font-bold text-[#000000]">{order.customerName}</h1>
            <StatusBadge
              tone={order.status === 'installed' ? 'green' : order.status === 'cancelled' ? 'red' : 'orange'}
              label={ORDER_STATUS_LABELS[order.status as D2cOrderStatus] || order.status}
            />
          </div>
          <p className="text-[12px] text-[#6B7280]">
            {order.id} · {order.mobile} · Placed {new Date(order.placedAt).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit && !order.erpJobOrderId && order.status !== 'awaiting_payment' && order.status !== 'cancelled' && (
            <button
              type="button"
              onClick={syncJobOrder}
              className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wrench size={14} />
              <span>Sync ERP JobOrder</span>
            </button>
          )}
          {canEdit && nextStatus && !order.flag && (
            <button
              type="button"
              onClick={moveStatus}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold cursor-pointer"
            >
              Move to {ORDER_STATUS_LABELS[nextStatus]}
            </button>
          )}
          {canRefund && refundablePaise > 0 && (
            <button
              type="button"
              onClick={() => setRefundModal(true)}
              className="h-9 px-3.5 rounded-lg border border-[#F5B7B1] bg-[#FDEDEC] text-[#E74C3C] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Refund</span>
            </button>
          )}
          {canEdit && order.status !== 'installed' && order.status !== 'cancelled' && (
            <button
              type="button"
              onClick={async () => {
                const reason = window.prompt(`Reason to cancel ${order.id}:`);
                if (!reason) return;
                setSaving(true);
                try {
                  const res = await fetch(`/api/d2c-admin/orders/${encodeURIComponent(order.id)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'cancel_order', reason }),
                  });
                  const data = await res.json();
                  if (!res.ok) toast.error(data.error || 'Could not cancel order.');
                  else {
                    toast.success('Order cancelled.');
                    await reload();
                  }
                } finally {
                  setSaving(false);
                }
              }}
              className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#E74C3C] hover:text-[#E74C3C] text-[12.5px] font-semibold cursor-pointer"
            >
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {order.flag && (
        <form
          onSubmit={markChecked}
          className="bg-[#FDEDEC] border border-[#F5B7B1] rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-[#E74C3C] font-bold text-[14px]">
            <AlertTriangle size={17} />
            <span>Flagged ({order.flag}): Order paused until payment is verified.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
              placeholder="Enter Razorpay verification note..."
              className="flex-1 min-w-[240px] h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
              required
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold cursor-pointer"
            >
              Mark Checked
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          <section className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Ordered Items</h2>
            <div className="divide-y divide-[#F0ECE4]">
              {(order.lines || []).map((l: any) => (
                <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-[14px] text-[#000000]">{l.title}</div>
                    <div className="text-[12px] text-[#6B7280]">
                      {l.sizeLabel} · {l.shadeName} {l.shadeCode ? `(${l.shadeCode})` : ''} · Qty {l.qty} · HSN {l.hsnCode}
                    </div>
                  </div>
                  <div className="text-right font-bold text-[14px] text-[#000000]">
                    {formatRupeesFromPaise(l.linePaise)}
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#E5DFD3] text-[13px] space-y-1 text-right">
              <div>Subtotal: {formatRupeesFromPaise(order.subtotalPaise)}</div>
              {order.setDiscountPaise > 0 && (
                <div className="text-[#27AE60]">Set Discount: -{formatRupeesFromPaise(order.setDiscountPaise)}</div>
              )}
              {order.couponDiscountPaise > 0 && (
                <div className="text-[#27AE60]">
                  Coupon ({order.couponCode}): -{formatRupeesFromPaise(order.couponDiscountPaise)}
                </div>
              )}
              <div>Delivery: {formatRupeesFromPaise(order.deliveryFeePaise)}</div>
              <div className="text-[15px] font-bold text-[#000000]">
                Total (Incl. 18% GST): {formatRupeesFromPaise(order.totalPaise)}
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">GST Documents &amp; PDFs</h2>
            <div className="flex flex-wrap gap-2.5">
              {(order.documents || []).map((doc: any) => (
                <a
                  key={doc.id}
                  href={`/api/d2c-admin/documents/${doc.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5"
                >
                  <FileText size={14} className="text-[#FF7700]" />
                  <span>
                    {doc.kind.toUpperCase()} · {doc.number}
                  </span>
                </a>
              ))}
              {(!order.documents || order.documents.length === 0) && (
                <span className="text-[12.5px] text-[#6B7280]">
                  Documents issue automatically on payment capture and dispatch.
                </span>
              )}
            </div>
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-5">
          <section className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-2 text-[13px]">
            <h2 className="text-[15px] font-bold text-[#000000]">Delivery &amp; ERP Link</h2>
            <p className="text-[#333333]">
              {addr.line1}, {addr.city}, {addr.state} {addr.pincode}
            </p>
            <p className="text-[12px] text-[#6B7280]">
              Install Slot: {order.installDate || 'Not set'} {order.installTime ? `· ${order.installTime}` : ''}
            </p>
            {order.buyerGstin && <p className="text-[12px] text-[#6B7280]">Buyer GSTIN: {order.buyerGstin}</p>}
            {order.erpClientId && (
              <div className="pt-1">
                <Link
                  href="/clients"
                  className="text-[12px] font-semibold text-[#FF7700] hover:underline"
                >
                  Open Customer in ERP Clients &rarr;
                </Link>
              </div>
            )}
            {order.erpJobOrder && (
              <div className="pt-2 space-y-1">
                <StatusBadge
                  tone="green"
                  label={`ERP Job: ${order.erpJobOrder.jobNumber} (${order.erpJobOrder.productionStatus || order.erpJobOrder.status})`}
                />
              </div>
            )}
            {order.installAssignment && (
              <div className="pt-2 border-t border-[#F0ECE4] space-y-1 text-[12px]">
                <div className="font-bold text-[#000000]">
                  Install Stage: {String(order.installAssignment.status || 'scheduled').replace(/_/g, ' ')}
                </div>
                {order.installAssignment.deliveryOtpCode && (
                  <div className="text-[#6B7280]">
                    Handover OTP: <strong className="text-[#000000]">{order.installAssignment.deliveryOtpCode}</strong>
                    {order.installAssignment.otpVerifiedAt ? ' (Verified)' : ''}
                  </div>
                )}
                {order.installAssignment.vehicle && (
                  <div className="text-[#6B7280]">Vehicle: {order.installAssignment.vehicle.number}</div>
                )}
                {order.installAssignment.customerSignName && (
                  <div className="text-[#27AE60] font-semibold">
                    Signed off by {order.installAssignment.customerSignName}
                    {order.installAssignment.customerRating ? ` (${order.installAssignment.customerRating}/5)` : ''}
                  </div>
                )}
                <Link href="/d2c/logistics" className="inline-block font-semibold text-[#FF7700] hover:underline pt-1">
                  Manage in Delivery &amp; Crew →
                </Link>
              </div>
            )}
          </section>

          {order.materialCheck && (
            <section className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-[#000000]">Raw Material BOM Check</h2>
                <StatusBadge
                  tone={order.materialCheck.hasShortage ? 'red' : order.materialCheck.lowStockCount > 0 ? 'orange' : 'green'}
                  label={
                    order.materialCheck.hasShortage
                      ? `${order.materialCheck.shortageCount} shortage`
                      : order.materialCheck.lowStockCount > 0
                        ? `${order.materialCheck.lowStockCount} low stock`
                        : 'Stock OK'
                  }
                />
              </div>
              <div className="text-[#6B7280]">
                FG Covered: <strong>{order.materialCheck.fgCoveredUnits}</strong> · MTO: <strong>{order.materialCheck.mtoUnits}</strong>
              </div>
              <div className="divide-y divide-[#F0ECE4]">
                {(Array.isArray(order.materialCheck.breakdownJson) ? order.materialCheck.breakdownJson : []).map((m: any) => (
                  <div key={m.materialId} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#333333]">
                      {m.name} ({m.requiredQty} {m.uom})
                    </span>
                    <span className={m.needsOrder ? 'font-bold text-[#E74C3C]' : m.belowReorder ? 'font-semibold text-[#FF7700]' : 'text-[#27AE60]'}>
                      {m.needsOrder ? `Order ${m.recommendedOrderQty}` : m.belowReorder ? 'Low' : 'OK'}
                    </span>
                  </div>
                ))}
              </div>
              <Link href="/inventory" className="block text-[12px] font-semibold text-[#FF7700] hover:underline">
                Open Main Inventory →
              </Link>
            </section>
          )}

          <section className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Staff Notes</h2>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(order.notes || []).map((n: any) => (
                <div key={n.id} className="p-2.5 rounded-lg bg-[#FAF8F5] text-[12px]">
                  <div className="font-bold text-[#000000]">{n.authorName}</div>
                  <div className="text-[#333333]">{n.text}</div>
                </div>
              ))}
            </div>
            {canEdit && (
              <form onSubmit={addNote} className="flex gap-2">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add internal note..."
                  className="flex-1 h-9 px-3 rounded-lg border border-[#D8D3CB] text-[12.5px]"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-lg bg-[#000000] text-white text-[12px] font-semibold cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}
          </section>
        </aside>
      </div>

      {refundModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={issueRefund}
            className="bg-white border border-[#D8D3CB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-[17px] font-bold text-[#000000]">Issue Refund &amp; Credit Note</h2>
            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Refund Amount (₹, max {Math.round(refundablePaise / 100)})
              </label>
              <input
                type="number"
                value={refundInr}
                onChange={(e) => setRefundInr(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Reason *</label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Customer cancelled or partial adjustment"
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundModal(false)}
                className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#E74C3C] text-white text-[13px] font-semibold cursor-pointer"
              >
                Confirm Refund
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
