'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { ArrowRightCircle, Loader2, MessageCircle, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';

const STAGES = ['All', 'NEW', 'CONTACTED', 'FOLLOW_UP', 'INTERESTED', 'QUALIFIED', 'CONVERTED', 'DISQUALIFIED'] as const;

export default function MobileLeadsClient({
  initialLeads,
  salesReps,
  canEdit,
  canAdd,
  canConvert,
  canAssign,
  canDelete,
}: {
  initialLeads: any[];
  salesReps: Array<{ id: string; name: string }>;
  canEdit: boolean;
  canAdd: boolean;
  canConvert: boolean;
  canAssign: boolean;
  canDelete: boolean;
}) {
  const [leads, setLeads] = useState(initialLeads);
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selected, setSelected] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Ahmedabad');
  const [contactPerson, setContactPerson] = useState('');
  const [note, setNote] = useState('');

  const reload = async () => {
    const res = await fetch('/api/lead-engine/leads?viewMode=all&limit=150', { cache: 'no-store' });
    const d = await res.json();
    if (Array.isArray(d?.leads)) setLeads(d.leads);
  };

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (stageFilter !== 'All' && l.status !== stageFilter) return false;
      if (q && !`${l.companyName} ${l.leadCode} ${l.phone || ''} ${l.city || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [leads, stageFilter, deferredSearch]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName, phone, city, contactPerson }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not add lead.');
      else {
        toast.success(`Added ${d.lead?.leadCode || 'Lead'}`);
        setCreateOpen(false);
        setCompanyName('');
        setPhone('');
        setContactPerson('');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const updateStage = async (leadId: string, status: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/lead-engine/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId, status }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Stage update failed.');
      else {
        toast.success(`Moved to ${status}`);
        setSelected((prev: any) => (prev ? { ...prev, status } : null));
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !note.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/lead-engine/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: selected.id, note: note.trim() }),
      });
      if (res.ok) {
        setNote('');
        toast.success('Note saved.');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const assignRep = async (leadId: string, assignedToId: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId, assignedToId: assignedToId || null }),
      });
      if (res.ok) {
        toast.success('Assignment updated.');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const convertToEnquiry = async (leadId: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/lead-engine/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not convert lead.');
      else {
        toast.success(`Converted to Enquiry ${d.enquiryNumber || ''}`);
        setSelected(null);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const deleteLead = async (leadId: string) => {
    if (!window.confirm('Delete this lead permanently?')) return;
    setBusy(true);
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(d.error || 'Could not delete lead.');
      else {
        toast.success('Lead deleted.');
        setSelected(null);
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
            placeholder="Search company, phone, city..."
            className="w-full pl-9 pr-4 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs"
          />
        </div>
        {canAdd && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 px-3.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {STAGES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStageFilter(st)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
              stageFilter === st ? 'bg-black text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.map((l) => (
          <div
            key={l.id}
            onClick={() => setSelected(l)}
            className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs space-y-1 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-black">{l.companyName}</div>
                <div className="text-[11px] text-gray-500">
                  {l.leadCode} · {l.city} · Tier {l.leadTier || 'B'}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF8F5] border border-gray-200">
                {l.status}
              </span>
            </div>
            <div className="text-xs text-gray-600 flex justify-between">
              <span>{l.phone || 'No phone'}</span>
              <span>{l.assignedTo?.name || 'Unassigned'}</span>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setSelected(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-gray-100 pb-2">
              <div>
                <h3 className="text-base font-bold text-black">{selected.companyName}</h3>
                <div className="text-[11px] font-mono text-gray-500">{selected.leadCode} · {selected.city}</div>
              </div>
              <button type="button" onClick={() => setSelected(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="flex gap-2">
              {selected.phone && (
                <a href={`tel:${selected.phone}`} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-black text-xs font-bold inline-flex items-center justify-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
              )}
              {selected.whatsappPhone && (
                <a href={`https://wa.me/${selected.whatsappPhone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex-1 py-2.5 rounded-xl bg-emerald-50 text-[#27AE60] text-xs font-bold inline-flex items-center justify-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
            </div>

            {canEdit && (
              <div className="flex flex-wrap gap-1.5">
                {['CONTACTED', 'FOLLOW_UP', 'INTERESTED', 'QUALIFIED', 'DISQUALIFIED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStage(selected.id, st)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                      selected.status === st ? 'bg-black text-white' : 'border border-gray-200 bg-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}

            {canAssign && (
              <select
                value={selected.assignedToId || ''}
                onChange={(e) => assignRep(selected.id, e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs"
              >
                <option value="">Unassigned</option>
                {salesReps.map((r) => <option key={r.id} value={r.id}>Rep: {r.name}</option>)}
              </select>
            )}

            {canEdit && (
              <form onSubmit={saveNote} className="flex gap-2">
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add call/visit note..." className="flex-1 h-9 px-3 rounded-xl border border-gray-200 text-xs" />
                <button type="submit" className="h-9 px-3.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Save</button>
              </form>
            )}

            <div className="flex gap-2 pt-1">
              {canConvert && !selected.convertedEnquiryId && (
                <button type="button" onClick={() => convertToEnquiry(selected.id)} className="flex-1 py-2.5 rounded-xl bg-[#27AE60] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                  <ArrowRightCircle className="w-4 h-4" /> Convert to Enquiry
                </button>
              )}
              {canDelete && (
                <button type="button" onClick={() => deleteLead(selected.id)} className="px-3 py-2.5 rounded-xl border border-red-200 text-[#E74C3C] text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Add Manual Lead</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company / Studio Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="Contact Person" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Lead</button>
          </form>
        </div>
      )}
    </div>
  );
}
