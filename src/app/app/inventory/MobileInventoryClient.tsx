'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDownUp, Loader2, PackagePlus, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatRupeesFromPaise } from '@/lib/d2c/format';

export default function MobileInventoryClient({
  initialRaw,
  initialChecks,
  initialFg,
  variants,
  canViewRaw,
  canViewFg,
  canEditRaw,
  canEditFg,
}: {
  initialRaw: any[];
  initialChecks: any[];
  initialFg: any[];
  variants: any[];
  canViewRaw: boolean;
  canViewFg: boolean;
  canEditRaw: boolean;
  canEditFg: boolean;
}) {
  const [tab, setTab] = useState<'raw' | 'fg' | 'alerts'>(canViewRaw ? 'raw' : 'fg');
  const [rawRows, setRawRows] = useState(initialRaw);
  const [fgRows, setFgRows] = useState(initialFg);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [busy, setBusy] = useState(false);

  // Add raw material
  const [newRawOpen, setNewRawOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Board');
  const [uom, setUom] = useState('Sheets');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [initialStock, setInitialStock] = useState('0');
  const [unitCostInr, setUnitCostInr] = useState('0');

  // Adjust raw ledger
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [entryType, setEntryType] = useState<'INWARD' | 'CONSUME' | 'ADJUSTMENT'>('INWARD');
  const [entryQty, setEntryQty] = useState('10');
  const [entryNote, setEntryNote] = useState('');

  // FG inward
  const [fgOpen, setFgOpen] = useState(false);
  const [fgSku, setFgSku] = useState(variants[0]?.sku || '');
  const [fgQty, setFgQty] = useState('1');
  const [fgNote, setFgNote] = useState('');

  const reloadRaw = async () => {
    const res = await fetch('/api/inventory/raw-materials', { cache: 'no-store' });
    const d = await res.json();
    if (d.ok) setRawRows(d.rows);
  };

  const reloadFg = async () => {
    const res = await fetch('/api/d2c-admin/inventory', { cache: 'no-store' });
    const d = await res.json();
    if (d.ok) setFgRows(d.rows);
  };

  const filteredRaw = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return rawRows.filter((r) => !q || `${r.code} ${r.name} ${r.category}`.toLowerCase().includes(q));
  }, [rawRows, deferredSearch]);

  const filteredFg = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return fgRows.filter((r) => !q || `${r.title} ${r.sku} ${r.shadeName}`.toLowerCase().includes(q));
  }, [fgRows, deferredSearch]);

  const createRaw = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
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
          initialStock: Number(initialStock),
          unitCostInr: Number(unitCostInr),
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not create material.');
      else {
        toast.success(`Added ${d.material.code}`);
        setNewRawOpen(false);
        setCode('');
        setName('');
        await reloadRaw();
      }
    } finally {
      setBusy(false);
    }
  };

  const postLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/inventory/raw-materials/${adjustTarget.id}/ledger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entryType, qty: Number(entryQty), note: entryNote }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Failed to update stock.');
      else {
        toast.success('Stock ledger updated.');
        setAdjustTarget(null);
        setEntryNote('');
        await reloadRaw();
      }
    } finally {
      setBusy(false);
    }
  };

  const postFg = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sku: fgSku, qty: Number(fgQty), unitCostInr: 0, note: fgNote }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Failed to post FG stock.');
      else {
        toast.success('FG stock updated.');
        setFgOpen(false);
        setFgNote('');
        await reloadFg();
      }
    } finally {
      setBusy(false);
    }
  };

  const visibleTabs: Array<['raw' | 'fg' | 'alerts', string]> = [];
  if (canViewRaw) visibleTabs.push(['raw', `Raw Materials (${rawRows.length})`]);
  if (canViewFg) visibleTabs.push(['fg', `Finished Goods (${fgRows.length})`]);
  if (canViewRaw) visibleTabs.push(['alerts', `BOM Checks (${initialChecks.length})`]);

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF7700]" />
        </div>
      )}

      <div className="flex gap-1.5">
        {visibleTabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 py-2 px-2 rounded-full text-[11px] font-bold cursor-pointer ${
              tab === id ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {((tab === 'raw' && canViewRaw) || (tab === 'fg' && canViewFg)) && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'raw' ? 'Search code, material...' : 'Search SKU, title...'}
              className="w-full pl-9 pr-4 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs"
            />
          </div>
          {tab === 'raw' && canViewRaw && canEditRaw && (
            <button type="button" onClick={() => setNewRawOpen(true)} className="h-10 px-3 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <PackagePlus className="w-4 h-4" /> Add
            </button>
          )}
          {tab === 'fg' && canViewFg && canEditFg && variants.length > 0 && (
            <button type="button" onClick={() => setFgOpen(true)} className="h-10 px-3 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" /> Inward
            </button>
          )}
        </div>
      )}

      {tab === 'raw' && canViewRaw && (
        <div className="space-y-2">
          {filteredRaw.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-gray-500">{r.code} · {r.category}</div>
                <div className="text-sm font-bold text-black truncate">{r.name}</div>
                <div className="text-xs text-gray-600">
                  Avail: <strong>{r.available}</strong> {r.uom} · Reorder: {r.reorderLevel}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  r.status === 'OUT_OF_STOCK' ? 'bg-red-50 text-[#EB5757] border-red-200' :
                  r.status === 'LOW_STOCK' ? 'bg-orange-50 text-[#FF7700] border-orange-200' :
                  'bg-emerald-50 text-[#27AE60] border-emerald-200'
                }`}>
                  {r.status.replace(/_/g, ' ')}
                </span>
                {canEditRaw && (
                  <button
                    type="button"
                    onClick={() => setAdjustTarget(r)}
                    className="h-7 px-2.5 rounded-lg bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowDownUp className="w-3 h-3" /> Stock
                  </button>
                )}
              </div>
            </div>
          ))}
          {filteredRaw.length === 0 && (
            <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-500 border border-gray-200">
              No raw materials found.
            </div>
          )}
        </div>
      )}

      {tab === 'fg' && canViewFg && (
        <div className="space-y-2">
          {filteredFg.map((r) => (
            <div key={r.sku} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-gray-500">{r.sku}</div>
                <div className="text-sm font-bold text-black truncate">{r.title}</div>
                <div className="text-xs text-gray-600">
                  {r.sizeLabel} · {r.shadeName} · Value {formatRupeesFromPaise(r.stockValuePaise || 0)}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-black text-black">{r.free} free</div>
                <div className="text-[11px] text-gray-500">{r.setAside} reserved</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'alerts' && canViewRaw && (
        <div className="space-y-2">
          {initialChecks.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 space-y-1 text-xs">
              <div className="flex justify-between font-bold text-black">
                <span>Order {c.orderId}</span>
                <span className={c.hasShortage ? 'text-[#EB5757]' : 'text-[#27AE60]'}>
                  {c.hasShortage ? `${c.shortageCount} shortages` : 'Stock OK'}
                </span>
              </div>
              <div className="text-gray-500">FG Covered: {c.fgCoveredUnits} · MTO Units: {c.mtoUnits}</div>
            </div>
          ))}
          {initialChecks.length === 0 && (
            <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-500 border border-gray-200">
              No order BOM checks recorded yet.
            </div>
          )}
        </div>
      )}

      {canViewRaw && canEditRaw && newRawOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setNewRawOpen(false)}>
          <form onSubmit={createRaw} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Add Raw Material</h3>
              <button type="button" onClick={() => setNewRawOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (RM-PLY-18) *" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                {['Board', 'Laminate', 'Fabric', 'Hardware', 'Foam', 'Metal', 'Packaging'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Material Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <div className="grid grid-cols-3 gap-2">
              <input value={uom} onChange={(e) => setUom(e.target.value)} placeholder="UOM" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
              <input type="number" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} placeholder="Init Qty" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
              <input type="number" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} placeholder="Reorder" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            </div>
            <input type="number" value={unitCostInr} onChange={(e) => setUnitCostInr(e.target.value)} placeholder="Unit Cost ₹" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Raw Material</button>
          </form>
        </div>
      )}

      {canViewRaw && canEditRaw && adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setAdjustTarget(null)}>
          <form onSubmit={postLedger} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">{adjustTarget.name}</h3>
              <button type="button" onClick={() => setAdjustTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="flex gap-1.5">
              {(['INWARD', 'CONSUME', 'ADJUSTMENT'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setEntryType(t)} className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${entryType === t ? 'bg-black text-white' : 'bg-gray-100 text-gray-700'}`}>
                  {t}
                </button>
              ))}
            </div>
            <input type="number" step="0.01" value={entryQty} onChange={(e) => setEntryQty(e.target.value)} placeholder={`Qty (${adjustTarget.uom})`} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={entryNote} onChange={(e) => setEntryNote(e.target.value)} placeholder="Note / Challan / Job Ref" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <button type="submit" className="w-full py-3 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Post Ledger Entry</button>
          </form>
        </div>
      )}

      {canViewFg && canEditFg && fgOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setFgOpen(false)}>
          <form onSubmit={postFg} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Post Finished Goods Entry</h3>
              <button type="button" onClick={() => setFgOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <select value={fgSku} onChange={(e) => setFgSku(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
              {variants.map((v) => <option key={v.sku} value={v.sku}>{v.product.name} · {v.sizeLabel} ({v.sku})</option>)}
            </select>
            <input type="number" value={fgQty} onChange={(e) => setFgQty(e.target.value)} placeholder="Qty (+ inward / - adjust)" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={fgNote} onChange={(e) => setFgNote(e.target.value)} placeholder="Note" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Post Stock</button>
          </form>
        </div>
      )}
    </div>
  );
}
