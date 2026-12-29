'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  StatusBadge,
  formatRupeesFromPaise,
} from './AdminUIPrimitives';

export default function InventoryClient({
  initialRows,
  variants,
  canEdit,
}: {
  initialRows: any[];
  variants: Array<{ sku: string; sizeLabel: string; shadeName: string; product: { name: string } }>;
  canEdit: boolean;
}) {
  const [rows, setRows] = useState(initialRows);
  const [modalOpen, setModalOpen] = useState(false);
  const [sku, setSku] = useState(variants[0]?.sku || '');
  const [qty, setQty] = useState('1');
  const [costInr, setCostInr] = useState('0');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    let valuePaise = 0;
    let costPaise = 0;
    let freeUnits = 0;
    let setAsideUnits = 0;
    let stalePaise = 0;
    for (const r of rows) {
      valuePaise += r.stockValuePaise || 0;
      costPaise += r.costPaise || 0;
      freeUnits += r.free || 0;
      setAsideUnits += r.setAside || 0;
      if (r.ageBand === 'stale') stalePaise += r.stockValuePaise || 0;
    }
    return { valuePaise, costPaise, freeUnits, setAsideUnits, stalePaise };
  }, [rows]);

  const submitStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku,
          qty: Number(qty),
          unitCostInr: Number(costInr),
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not post stock entry.');
        return;
      }
      const listRes = await fetch('/api/d2c-admin/inventory');
      const listData = await listRes.json();
      if (listData.ok) setRows(listData.rows);
      setModalOpen(false);
      setNote('');
      toast.success('Finished goods ledger updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="D2C Finished Goods Inventory"
        subtitle="Insert-only FIFO stock ledger per finished SKU. Raw material stock & shortage alerts live in Raw Material Inventory."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inventory"
              prefetch={true}
              className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center"
            >
              Raw Material Inventory →
            </Link>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={15} />
                <span>Add / Adjust Stock</span>
              </button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Selling Value</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            {formatRupeesFromPaise(totals.valuePaise)}
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">At Cost</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            {formatRupeesFromPaise(totals.costPaise)}
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Free vs. Set Aside</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            {totals.freeUnits} free · {totals.setAsideUnits} reserved
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Aged &gt; 60 Days</div>
          <div className="text-[22px] font-bold text-[#E74C3C] mt-1">
            {formatRupeesFromPaise(totals.stalePaise)}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
              <th className="py-3 px-4">Product / SKU</th>
              <th className="py-3 px-4">In Stock</th>
              <th className="py-3 px-4">Set Aside</th>
              <th className="py-3 px-4">Free</th>
              <th className="py-3 px-4">Selling Value</th>
              <th className="py-3 px-4">FIFO Age</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4]">
            {rows.map((r) => (
              <tr key={r.sku} className="hover:bg-[#FAF8F5]">
                <td className="py-3 px-4">
                  <div className="font-bold text-[#000000]">{r.title}</div>
                  <div className="text-[11.5px] text-[#6B7280]">
                    {r.sizeLabel} · {r.shadeName} · {r.sku}
                  </div>
                </td>
                <td className="py-3 px-4 font-semibold">{r.inStock}</td>
                <td className="py-3 px-4">{r.setAside}</td>
                <td className="py-3 px-4 font-bold">{r.free}</td>
                <td className="py-3 px-4">{formatRupeesFromPaise(r.stockValuePaise)}</td>
                <td className="py-3 px-4">
                  <StatusBadge
                    tone={r.ageBand === 'stale' ? 'red' : r.ageBand === 'old' ? 'orange' : 'green'}
                    label={r.oldestDays != null ? `${r.oldestDays} days` : '–'}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#6B7280]">
                  No finished goods stock logged yet. All /showcase items currently sell as Made-to-Order.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={submitStock}
            className="bg-white border border-[#D8D3CB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-[17px] font-bold text-[#000000]">Post Finished Goods Entry</h2>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Variant SKU</label>
              <select
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              >
                {variants.map((v) => (
                  <option key={v.sku} value={v.sku}>
                    {v.product.name} · {v.sizeLabel} · {v.shadeName} ({v.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Qty (+ inward / - adjust)</label>
                <input
                  type="number"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Unit Cost (₹)</label>
                <input
                  type="number"
                  value={costInr}
                  onChange={(e) => setCostInr(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Reference / Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Batch DF/JO/26-27/0012"
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer"
              >
                Post Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
