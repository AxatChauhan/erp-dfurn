'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Plus, Printer, Wrench, X } from 'lucide-react';
import { toast } from 'sonner';
import { openJobTravelerPrint } from '@/lib/d2c/print-sheets';

export default function MobileJobsClient({
  initialJobs,
  clients,
  wonQuotes,
  canEdit,
}: {
  initialJobs: any[];
  clients: any[];
  wonQuotes: any[];
  canEdit: boolean;
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [filter, setFilter] = useState('All');
  const [active, setActive] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [quoteId, setQuoteId] = useState('');
  const [totalInr, setTotalInr] = useState('0');
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const res = await fetch('/api/job-orders', { cache: 'no-store' });
    const data = await res.json();
    if (data.ok) setJobs(data.jobOrders);
  };

  const filtered = jobs.filter((j) => filter === 'All' || j.status === filter);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = quoteId ? { quotationId: quoteId } : { clientId, grandTotal: Number(totalInr || 0) };
      const res = await fetch('/api/job-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Failed.');
      else {
        toast.success(`Created ${d.jobOrder.jobNumber}`);
        setCreateOpen(false);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/job-orders/${active.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: active.status,
          bomStatus: active.bomStatus,
          procurementStatus: active.procurementStatus,
          productionStatus: active.productionStatus,
        }),
      });
      if (res.ok) {
        toast.success(`Updated ${active.jobNumber}`);
        setActive(null);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (j: any) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/job-orders/${j.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postFgInward: true }),
      });
      if (res.ok) {
        toast.success(`Completed ${j.jobNumber}`);
        setActive(null);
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

      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {['All', 'Planned', 'In Progress', 'On Hold', 'Completed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                filter === st ? 'bg-black text-white' : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-3 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {filtered.map((j) => (
          <div
            key={j.id}
            onClick={() => canEdit && setActive({ ...j })}
            className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs space-y-1.5 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-gray-500">{j.jobNumber}</div>
                <div className="text-sm font-bold text-black">{j.client?.name || 'Client'}</div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                j.status === 'Completed' ? 'bg-emerald-50 text-[#27AE60] border-emerald-200' :
                j.status === 'On Hold' ? 'bg-red-50 text-[#E74C3C] border-red-200' :
                'bg-orange-50 text-[#FF7700] border-orange-200'
              }`}>
                {j.status}
              </span>
            </div>
            <div className="text-[11px] text-gray-600">
              BOM: {j.bomStatus} · Proc: {j.procurementStatus} · Floor: <strong>{j.productionStatus}</strong>
            </div>
          </div>
        ))}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">New Job Order</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            {wonQuotes.length > 0 && (
              <select value={quoteId} onChange={(e) => setQuoteId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
                <option value="">Or select Won Quotation...</option>
                {wonQuotes.map((q) => (
                  <option key={q.id} value={q.id}>{q.quotationNumber || q.code} · {q.client?.name}</option>
                ))}
              </select>
            )}
            {!quoteId && (
              <>
                <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="number" value={totalInr} onChange={(e) => setTotalInr(e.target.value)} placeholder="Value ₹" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
              </>
            )}
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Create Job Order</button>
          </form>
        </div>
      )}

      {active && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setActive(null)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black flex items-center gap-1.5">
                <Wrench className="w-4 h-4" /> {active.jobNumber}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openJobTravelerPrint(active)}
                  className="h-8 px-2.5 rounded-lg border border-gray-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Traveler
                </button>
                <button type="button" onClick={() => setActive(null)}><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={active.status} onChange={(e) => setActive({ ...active, status: e.target.value })} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                {['Planned', 'In Progress', 'On Hold', 'Completed', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={active.productionStatus} onChange={(e) => setActive({ ...active, productionStatus: e.target.value })} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                {['Pending', 'Planned', 'In Production', 'Ready for Dispatch', 'Out for Delivery', 'Completed'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={active.bomStatus} onChange={(e) => setActive({ ...active, bomStatus: e.target.value })} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                {['Pending', 'In Progress', 'Completed'].map((s) => <option key={s} value={s}>BOM: {s}</option>)}
              </select>
              <select value={active.procurementStatus} onChange={(e) => setActive({ ...active, procurementStatus: e.target.value })} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                {['Pending', 'In Progress', 'Completed'].map((s) => <option key={s} value={s}>Proc: {s}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-3 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Save Stages</button>
              {active.status !== 'Completed' && (
                <button type="button" onClick={() => handleComplete(active)} className="flex-1 py-3 rounded-xl bg-[#27AE60] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                  <CheckCircle2 className="w-4 h-4" /> Complete
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
