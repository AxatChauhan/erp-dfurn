'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, PackagePlus, Plus, Search, ArrowDownUp } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  StatusBadge,
  formatRupeesFromPaise,
} from '@/components/d2c-admin/AdminUIPrimitives';

const CATEGORIES = ['All', 'Board', 'Laminate', 'Fabric', 'Hardware', 'Foam', 'Metal', 'Packaging'];

export default function RawInventoryClient({
  initialRows,
  initialChecks,
  recentAlerts,
  canEdit,
  canProcure,
}: {
  initialRows: any[];
  initialChecks: any[];
  recentAlerts: any[];
  canEdit: boolean;
  canProcure: boolean;
}) {
  const [rows, setRows] = useState(initialRows);
  const [checks, setChecks] = useState(initialChecks);
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LOW'>('ALL');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [saving, setSaving] = useState(false);

  const [newOpen, setNewOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Board');
  const [uom, setUom] = useState('Sheets');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [minOrderQty, setMinOrderQty] = useState('5');
  const [leadTimeDays, setLeadTimeDays] = useState('5');
  const [unitCostInr, setUnitCostInr] = useState('0');
  const [initialStock, setInitialStock] = useState('0');
  const [supplierName, setSupplierName] = useState('');

  const [ledgerTarget, setLedgerTarget] = useState<any | null>(null);
  const [entryType, setEntryType] = useState<'INWARD' | 'CONSUME' | 'ADJUSTMENT'>('INWARD');
  const [entryQty, setEntryQty] = useState('10');
  const [entryNote, setEntryNote] = useState('');

  const reload = async () => {
    const res = await fetch('/api/inventory/raw-materials', { cache: 'no-store' });
    const data = await res.json();
    if (data.ok) {
      setRows(data.rows);
      setChecks(data.recentChecks || []);
    }
  };

  const totals = useMemo(() => {
    let lowCount = 0;
    let outCount = 0;
    let totalValuePaise = 0;
    for (const r of rows) {
      if (r.status === 'OUT_OF_STOCK') outCount++;
      if (r.status === 'LOW_STOCK' || r.status === 'OUT_OF_STOCK') lowCount++;
      totalValuePaise += r.stockValuePaise || 0;
    }
    return { total: rows.length, lowCount, outCount, totalValuePaise };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (catFilter !== 'All' && r.category !== catFilter) return false;
      if (statusFilter === 'LOW' && r.status === 'IN_STOCK') return false;
      if (q && !`${r.code} ${r.name} ${r.supplierName || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, catFilter, statusFilter, deferredSearch]);

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/inventory/raw-materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          name,
          category,
          uom,
          reorderLevel: Number(reorderLevel),
          minOrderQty: Number(minOrderQty),
          leadTimeDays: Number(leadTimeDays),
          unitCostInr: Number(unitCostInr),
          initialStock: Number(initialStock),
          supplierName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create raw material.');
        return;
      }
      setNewOpen(false);
      setCode('');
      setName('');
      setSupplierName('');
      toast.success(`Added ${data.material.code}`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const handlePostLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/inventory/raw-materials/${ledgerTarget.id}/ledger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryType,
          qty: Number(entryQty),
          note: entryNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update stock ledger.');
        return;
      }
      setLedgerTarget(null);
      setEntryNote('');
      toast.success('Raw material stock updated.');
      await reload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Raw Material Inventory"
        subtitle="Master raw material stock ledger backing product BOMs, D2C storefront orders, and procurement alerts."
        infoText="When a paid D2C order arrives, Finished Goods are checked first; remaining MTO units explode BOM parts and fabric meters against available stock here."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/d2c/inventory"
              prefetch={true}
              className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center"
            >
              FG Inventory →
            </Link>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setNewOpen(true)}
                className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PackagePlus size={15} />
                <span>Add Raw Material</span>
              </button>
            ) : null}
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Active Materials</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">{totals.total}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">On-Hand Value</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            {totals.total ? formatRupeesFromPaise(totals.totalValuePaise) : '–'}
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Low / Out of Stock</div>
          <div className="text-[22px] font-bold text-[#E74C3C] mt-1">
            {totals.lowCount} <span className="text-[13px] font-normal text-[#6B7280]">({totals.outCount} zero)</span>
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Orders Needing Materials</div>
          <div className="text-[22px] font-bold text-[#FF7700] mt-1">{checks.length}</div>
        </div>
      </div>

      {/* Order Shortage Alerts */}
      {(checks.length > 0 || recentAlerts.length > 0) && (
        <section className="bg-white border border-[#F5B7B1] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#E74C3C] font-bold text-[14px]">
              <AlertTriangle size={16} />
              <span>Order Arrival Material Shortages ({checks.length})</span>
            </div>
            {canProcure && (
              <span className="text-[11.5px] text-[#6B7280]">
                Stock inward immediately to release reserved production
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {checks.slice(0, 6).map((c) => {
              const items = Array.isArray(c.breakdownJson)
                ? (c.breakdownJson as any[]).filter((m) => m.needsOrder || m.belowReorder)
                : [];
              return (
                <div key={c.id} className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/d2c/orders/${encodeURIComponent(c.orderId)}`}
                      className="font-bold text-[13px] text-[#000000] hover:text-[#FF7700]"
                    >
                      {c.orderId} · {c.order?.customerName || 'Buyer'}
                    </Link>
                    <StatusBadge tone="red" label={`${c.shortageCount} short`} />
                  </div>
                  <div className="text-[12px] text-[#333333] space-y-0.5">
                    {items.slice(0, 3).map((m) => (
                      <div key={m.materialId}>
                        {m.name}: need {m.requiredQty} {m.uom}, avail {m.availableQty} ·{' '}
                        <strong className="text-[#E74C3C]">
                          {m.needsOrder ? `Order ${m.recommendedOrderQty} ${m.uom}` : 'Below reorder'}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`h-8 px-3 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                catFilter === c
                  ? 'bg-[#000000] text-white'
                  : 'bg-white border border-[#D8D3CB] text-[#333333] hover:border-[#000000]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter((s) => (s === 'ALL' ? 'LOW' : 'ALL'))}
            className={`h-9 px-3 rounded-lg text-[12px] font-semibold cursor-pointer ${
              statusFilter === 'LOW'
                ? 'bg-[#000000] text-white'
                : 'bg-white border border-[#D8D3CB] text-[#333333]'
            }`}
          >
            Low / Out Only
          </button>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, name, supplier..."
              className="h-9 pl-8 pr-3 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px] w-60"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
              <th className="py-3 px-4">Material</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">On Hand</th>
              <th className="py-3 px-4">Reserved</th>
              <th className="py-3 px-4">Available</th>
              <th className="py-3 px-4">Reorder Level</th>
              <th className="py-3 px-4">Status</th>
              {canEdit && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={canEdit ? 8 : 7} className="py-10 text-center text-[#6B7280]">
                  No raw materials match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#000000]">{r.name}</div>
                    <div className="text-[11.5px] text-[#6B7280]">
                      {r.code}
                      {r.supplierName ? ` · ${r.supplierName}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4">{r.category}</td>
                  <td className="py-3 px-4 font-semibold">
                    {r.onHand} {r.uom}
                  </td>
                  <td className="py-3 px-4">{r.reserved} {r.uom}</td>
                  <td className="py-3 px-4 font-bold">
                    {r.available} {r.uom}
                  </td>
                  <td className="py-3 px-4">
                    {r.reorderLevel} {r.uom}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge
                      tone={r.status === 'OUT_OF_STOCK' ? 'red' : r.status === 'LOW_STOCK' ? 'orange' : 'green'}
                      label={r.status === 'OUT_OF_STOCK' ? 'Out of Stock' : r.status === 'LOW_STOCK' ? 'Low Stock' : 'In Stock'}
                    />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerTarget(r);
                          setEntryType('INWARD');
                          setEntryQty(String(r.minOrderQty || 10));
                        }}
                        className="h-8 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowDownUp size={13} />
                        <span>Stock Entry</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Material Modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateMaterial}
            className="bg-white rounded-2xl border border-[#E5DFD3] max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-[17px] font-bold text-[#000000]">Add Raw Material</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Material Code *</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="RM-PLY-18MM"
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px] bg-white"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Material Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="18mm BWP Commercial Plywood"
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">UOM</label>
                <input
                  value={uom}
                  onChange={(e) => setUom(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Opening Stock</label>
                <input
                  type="number"
                  step="any"
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Unit Cost (₹)</label>
                <input
                  type="number"
                  step="any"
                  value={unitCostInr}
                  onChange={(e) => setUnitCostInr(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Reorder Level</label>
                <input
                  type="number"
                  step="any"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Min Order Qty</label>
                <input
                  type="number"
                  step="any"
                  value={minOrderQty}
                  onChange={(e) => setMinOrderQty(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Lead Time (Days)</label>
                <input
                  type="number"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Preferred Supplier</label>
              <input
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Optional supplier name"
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} />
                <span>Create</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Entry Modal */}
      {ledgerTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePostLedger}
            className="bg-white rounded-2xl border border-[#E5DFD3] max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div>
              <h2 className="text-[16px] font-bold text-[#000000]">{ledgerTarget.name}</h2>
              <p className="text-[12px] text-[#6B7280]">
                {ledgerTarget.code} · Available: {ledgerTarget.available} {ledgerTarget.uom}
              </p>
            </div>
            <div className="flex gap-2">
              {(['INWARD', 'CONSUME', 'ADJUSTMENT'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEntryType(t)}
                  className={`flex-1 h-9 rounded-lg text-[12px] font-semibold cursor-pointer ${
                    entryType === t
                      ? 'bg-[#000000] text-white'
                      : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Quantity ({ledgerTarget.uom}) *
              </label>
              <input
                type="number"
                step="any"
                required
                value={entryQty}
                onChange={(e) => setEntryQty(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Note / PO Reference</label>
              <input
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                placeholder="e.g. PO-2026-114 inward receipt"
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLedgerTarget(null)}
                className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer"
              >
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
