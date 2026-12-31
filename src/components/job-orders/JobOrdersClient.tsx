'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Download, Plus, Printer, Search, Trash2, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { downloadCsvRows, openJobTravelerPrint } from '@/lib/d2c/print-sheets';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  PillToggle,
  StatusBadge,
} from '@/components/d2c-admin/AdminUIPrimitives';

const JOB_STATUSES = ['Planned', 'In Progress', 'On Hold', 'Completed', 'Cancelled'] as const;
const STAGE_STEPS = ['Pending', 'In Progress', 'Completed'] as const;
const PROD_STEPS = ['Pending', 'Planned', 'In Production', 'Ready for Dispatch', 'Out for Delivery', 'Completed'] as const;

export default function JobOrdersClient({
  initialJobOrders,
  clients,
  wonQuotes,
  canEdit,
  isSuperAdmin,
}: {
  initialJobOrders: any[];
  clients: any[];
  wonQuotes: any[];
  canEdit: boolean;
  isSuperAdmin: boolean;
}) {
  const [jobs, setJobs] = useState(initialJobOrders);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'quote' | 'direct'>('quote');
  const [selectedQuoteId, setSelectedQuoteId] = useState(wonQuotes[0]?.id || '');
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [dueDate, setDueDate] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [grandTotal, setGrandTotal] = useState('0');

  const [activeJob, setActiveJob] = useState<any | null>(null);

  const reload = async () => {
    const res = await fetch('/api/job-orders', { cache: 'no-store' });
    const data = await res.json();
    if (data.ok) setJobs(data.jobOrders);
  };

  const kpis = useMemo(() => {
    let planned = 0;
    let inProgress = 0;
    let onHold = 0;
    let completed = 0;
    for (const j of jobs) {
      if (j.status === 'Planned') planned++;
      else if (j.status === 'In Progress') inProgress++;
      else if (j.status === 'On Hold') onHold++;
      else if (j.status === 'Completed') completed++;
    }
    return { total: jobs.length, planned, inProgress, onHold, completed };
  }, [jobs]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return jobs.filter((j) => {
      if (statusFilter !== 'all' && j.status !== statusFilter) return false;
      if (q) {
        const hay = `${j.jobNumber} ${j.client?.name || ''} ${j.poNumber || ''} ${j.quotationCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [jobs, statusFilter, deferredSearch]);

  const createJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload =
        sourceMode === 'quote' && selectedQuoteId
          ? { quotationId: selectedQuoteId, productionDueDate: dueDate || null, poNumber }
          : { clientId: selectedClientId, grandTotal: Number(grandTotal || 0), productionDueDate: dueDate || null, poNumber };
      const res = await fetch('/api/job-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create Job Order.');
        return;
      }
      toast.success(`Created ${data.jobOrder.jobNumber}.`);
      setCreateOpen(false);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const updateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/job-orders/${activeJob.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: activeJob.status,
          bomStatus: activeJob.bomStatus,
          procurementStatus: activeJob.procurementStatus,
          productionStatus: activeJob.productionStatus,
          projectManagerName: activeJob.projectManagerName,
          holdReason: activeJob.holdReason,
          productionDueDate: activeJob.productionDueDate ? String(activeJob.productionDueDate).slice(0, 10) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update Job Order.');
        return;
      }
      toast.success(`Updated ${activeJob.jobNumber}.`);
      setActiveJob(null);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const completeAndPostFg = async (job: any) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/job-orders/${job.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postFgInward: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not complete Job Order.');
        return;
      }
      toast.success(`Completed ${job.jobNumber} and updated linked D2C orders.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const deleteJob = async (job: any) => {
    if (!window.confirm(`Delete Job Order ${job.jobNumber}?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/job-orders/${job.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not delete Job Order.');
        return;
      }
      toast.success(`Deleted ${job.jobNumber}.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Production Job Orders"
        subtitle="Track factory builds from Won B2B Quotations and D2C Storefront orders across BOM, Procurement, Production, and Dispatch."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                downloadCsvRows(
                  'dfurn-job-orders.csv',
                  ['Job Number', 'Client', 'PO / Quote', 'Status', 'BOM', 'Procurement', 'Floor Stage', 'Grand Total'],
                  filtered.map((j) => [
                    j.jobNumber,
                    j.client?.name || '',
                    j.poNumber || j.quotationCode || '',
                    j.status,
                    j.bomStatus,
                    j.procurementStatus,
                    j.productionStatus,
                    j.grandTotal || 0,
                  ])
                )
              }
              className="h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={15} />
                <span>New Job Order</span>
              </button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Total Jobs</div>
          <div className="text-[22px] font-bold text-[#000000] mt-0.5">{kpis.total}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Planned</div>
          <div className="text-[22px] font-bold text-[#000000] mt-0.5">{kpis.planned}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">In Progress</div>
          <div className="text-[22px] font-bold text-[#FF7700] mt-0.5">{kpis.inProgress}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">On Hold</div>
          <div className="text-[22px] font-bold text-[#E74C3C] mt-0.5">{kpis.onHold}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Completed</div>
          <div className="text-[22px] font-bold text-[#27AE60] mt-0.5">{kpis.completed}</div>
        </div>
      </div>

      <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <PillToggle
          options={[
            { value: 'all', label: `All (${jobs.length})` },
            { value: 'Planned', label: 'Planned' },
            { value: 'In Progress', label: 'In Progress' },
            { value: 'On Hold', label: 'On Hold' },
            { value: 'Completed', label: 'Completed' },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />
        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search DF/JO, client, PO, quote..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D8D3CB] text-[13px]"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
              <th className="py-3 px-4">Job Order &amp; Client</th>
              <th className="py-3 px-4">Source / PO</th>
              <th className="py-3 px-4">BOM · Procure · Prod</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Value</th>
              {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4]">
            {filtered.map((j) => (
              <tr key={j.id} className="hover:bg-[#FAF8F5]/60">
                <td className="py-3 px-4">
                  <div className="font-bold text-[#000000]">{j.jobNumber}</div>
                  <div className="text-[12px] text-[#6B7280]">
                    {j.client?.name || 'Client'} · {j.client?.clientCode || ''}
                  </div>
                </td>
                <td className="py-3 px-4 text-[12px] text-[#333333]">
                  <div>{j.orderTypeName || 'Order'}</div>
                  <div className="text-[#6B7280]">
                    {j.poNumber || j.quotationCode || '–'}
                    {j.d2cOrders?.[0]?.id && (
                      <>
                        {' · '}
                        <Link href={`/d2c/orders/${encodeURIComponent(j.d2cOrders[0].id)}`} className="underline text-[#FF7700]">
                          {j.d2cOrders[0].id}
                        </Link>
                      </>
                    )}
                  </div>
                </td>
                <td className="py-3 px-4 text-[12px] text-[#333333]">
                  BOM: <strong>{j.bomStatus}</strong> · Proc: <strong>{j.procurementStatus}</strong>
                  <div className="text-[#6B7280]">Floor: {j.productionStatus}</div>
                </td>
                <td className="py-3 px-4">
                  <StatusBadge
                    tone={j.status === 'Completed' ? 'green' : j.status === 'On Hold' || j.status === 'Cancelled' ? 'red' : 'orange'}
                    label={j.status}
                  />
                </td>
                <td className="py-3 px-4 text-right font-bold text-[#000000]">
                  {j.grandTotal ? `₹${Math.round(j.grandTotal).toLocaleString('en-IN')}` : '–'}
                </td>
                {canEdit && (
                  <td className="py-3 px-4 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openJobTravelerPrint(j)}
                        className="h-8 px-2.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title="Print Factory Traveler"
                      >
                        <Printer size={12} />
                        <span>Traveler</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveJob({ ...j })}
                        className="h-8 px-2.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Wrench size={12} />
                        <span>Update</span>
                      </button>
                      {j.status !== 'Completed' && j.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => completeAndPostFg(j)}
                          className="h-8 px-2.5 rounded-lg bg-[#27AE60] text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 size={12} />
                          <span>Complete</span>
                        </button>
                      )}
                      {isSuperAdmin && (!j.d2cOrders || j.d2cOrders.length === 0) && (
                        <button
                          type="button"
                          onClick={() => deleteJob(j)}
                          className="h-8 px-2 rounded-lg border border-[#F5B7B1] text-[#E74C3C] cursor-pointer"
                          title="Delete Job Order"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#6B7280]">No Job Orders match your filter.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={createJob} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-[17px] font-bold">New Production Job Order</h2>
            <PillToggle
              options={[
                { value: 'quote', label: 'From Quotation' },
                { value: 'direct', label: 'Direct Client' },
              ]}
              value={sourceMode}
              onChange={setSourceMode}
            />
            {sourceMode === 'quote' ? (
              <div>
                <label className="block text-[12px] font-semibold mb-1">Approved / Won Quotation</label>
                <select value={selectedQuoteId} onChange={(e) => setSelectedQuoteId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required>
                  <option value="">Select quotation...</option>
                  {wonQuotes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.quotationNumber || q.code || q.id} · {q.client?.name || 'Client'}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Client *</label>
                  <select value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.clientCode})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Order Total (₹)</label>
                  <input type="number" value={grandTotal} onChange={(e) => setGrandTotal(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">PO Number</label>
                <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} placeholder="Optional" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Due Date</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Create Job Order</button>
            </div>
          </form>
        </div>
      )}

      {activeJob && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={updateJob} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-[17px] font-bold">Update {activeJob.jobNumber}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Job Status</label>
                <select value={activeJob.status} onChange={(e) => setActiveJob({ ...activeJob, status: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                  {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Production Floor</label>
                <select value={activeJob.productionStatus} onChange={(e) => setActiveJob({ ...activeJob, productionStatus: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                  {PROD_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">BOM Status</label>
                <select value={activeJob.bomStatus} onChange={(e) => setActiveJob({ ...activeJob, bomStatus: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                  {STAGE_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Procurement</label>
                <select value={activeJob.procurementStatus} onChange={(e) => setActiveJob({ ...activeJob, procurementStatus: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                  {STAGE_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Project Manager</label>
              <input value={activeJob.projectManagerName || ''} onChange={(e) => setActiveJob({ ...activeJob, projectManagerName: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
            </div>
            {activeJob.status === 'On Hold' && (
              <div>
                <label className="block text-[12px] font-semibold mb-1">Hold Reason</label>
                <input value={activeJob.holdReason || ''} onChange={(e) => setActiveJob({ ...activeJob, holdReason: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveJob(null)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[13px] font-semibold cursor-pointer">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
