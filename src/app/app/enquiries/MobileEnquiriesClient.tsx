'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { useMobileApp } from '../MobileAppContext';
import MobileEnquiryCard from './components/MobileEnquiryCard';
import MobileEnquiryDetailSheet from './components/MobileEnquiryDetailSheet';

interface MobileEnquiriesClientProps {
  initialEnquiries: any[];
  categories: any[];
  sourceCategories: any[];
  salespersons: any[];
  clients: any[];
  lostReasons: any[];
  userRole: string;
}

const BUCKETS = ['All', 'New', 'Qualified', 'Quoted', 'Converted', 'Lost'] as const;

export default function MobileEnquiriesClient({
  initialEnquiries,
  categories,
  sourceCategories,
  salespersons,
  clients,
  lostReasons,
  userRole,
}: MobileEnquiriesClientProps) {
  const { can } = useMobileApp();
  const canEdit = can('enquiries.edit');
  const canDelete = can('enquiries.delete');

  const [enquiries, setEnquiries] = useState<any[]>(initialEnquiries || []);
  const [search, setSearch] = useState('');
  const [filterBucket, setFilterBucket] = useState<string>('All');
  const [selectedEnquiry, setSelectedEnquiry] = useState<any | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [saving, setSaving] = useState(false);
  const [clientMode, setClientMode] = useState<'existing' | 'new'>('existing');
  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [rawName, setRawName] = useState('');
  const [rawPhone, setRawPhone] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [sourceCategoryId, setSourceCategoryId] = useState(sourceCategories[0]?.id || '');
  const [salespersonId, setSalespersonId] = useState(salespersons[0]?.id || '');
  const [opportunityValue, setOpportunityValue] = useState('');
  const [brief, setBrief] = useState('');

  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((e) => {
      if (filterBucket === 'Lost') {
        if (e.outcome !== 'Lost') return false;
      } else if (filterBucket !== 'All') {
        if (e.outcome === 'Lost' || e.stage !== filterBucket) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const clientName = (e.client?.name || e.rawName || '').toLowerCase();
        const phone = (Array.isArray(e.client?.phones) ? e.client.phones[0] : e.rawPhone || '').toLowerCase();
        const code = (e.enquiryNumber || e.enquiryCode || '').toLowerCase();
        const cat = (e.category?.name || '').toLowerCase();
        if (
          !clientName.includes(q) &&
          !phone.includes(q) &&
          !code.includes(q) &&
          !cat.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [enquiries, filterBucket, search]);

  const reloadList = async () => {
    const res = await fetch('/api/enquiries', { cache: 'no-store' });
    const data = await res.json();
    if (Array.isArray(data?.enquiries)) {
      setEnquiries(data.enquiries);
      if (selectedEnquiry) {
        const refreshed = data.enquiries.find((x: any) => x.id === selectedEnquiry.id);
        if (refreshed) setSelectedEnquiry(refreshed);
      }
    }
  };

  const handleUpdated = (updated: any) => {
    if (!updated) {
      setSelectedEnquiry(null);
      reloadList();
      return;
    }
    setEnquiries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    setSelectedEnquiry(updated);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload =
        clientMode === 'existing'
          ? {
              clientId,
              categoryId,
              sourceCategoryId,
              salespersonId: salespersonId || null,
              opportunityValue: opportunityValue ? Number(opportunityValue) : 0,
              brief,
            }
          : {
              clientName: rawName,
              clientPhone: rawPhone,
              clientCountry: 'IN',
              clientType: 'Individual',
              businessMode: 'B2C',
              categoryId,
              sourceCategoryId,
              salespersonId: salespersonId || null,
              opportunityValue: opportunityValue ? Number(opportunityValue) : 0,
              brief,
            };
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create enquiry.');
        return;
      }
      toast.success(`Created ${data.enquiryNumber || 'Enquiry'}.`);
      setCreateOpen(false);
      setStep(1);
      setBrief('');
      setOpportunityValue('');
      setRawName('');
      setRawPhone('');
      await reloadList();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Search + Create Row */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client, phone, or code..."
            className="w-full pl-9 pr-9 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs shadow-2xs focus:outline-none focus:ring-2 focus:ring-black"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="p-1 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 px-3.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        )}
      </div>

      {/* Filter Pills - Selected state is strictly Black (#000000) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-3 px-3">
        {BUCKETS.map((bucket) => {
          const isSelected = filterBucket === bucket;
          return (
            <button
              key={bucket}
              type="button"
              onClick={() => setFilterBucket(bucket)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex-shrink-0 ${
                isSelected
                  ? 'bg-black text-white shadow-xs'
                  : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {bucket}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between px-1 text-[11px] text-gray-500 font-medium">
        <span>Showing {filteredEnquiries.length} enquiries</span>
        <span>{filterBucket === 'All' ? 'All Pipelines' : filterBucket}</span>
      </div>

      {filteredEnquiries.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-gray-200 mt-2">
          <p className="text-xs font-semibold text-gray-700 mb-1">No enquiries found</p>
          <p className="text-[11px] text-gray-400">
            {search ? 'Try clearing your search query' : 'No active enquiries in this pipeline'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredEnquiries.map((enq) => (
            <MobileEnquiryCard
              key={enq.id}
              enquiry={enq}
              onSelect={(item) => setSelectedEnquiry(item)}
            />
          ))}
        </div>
      )}

      {selectedEnquiry && (
        <MobileEnquiryDetailSheet
          enquiry={selectedEnquiry}
          onClose={() => setSelectedEnquiry(null)}
          onUpdate={handleUpdated}
          lostReasons={lostReasons}
          canEdit={canEdit}
          canDelete={canDelete}
          isSuperAdmin={userRole === 'SUPER_ADMIN'}
        />
      )}

      {/* 2-Step Milestone Wizard Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#FF7700]">Step {step} of 2</div>
                <h3 className="text-sm font-bold text-black">New Enquiry</h3>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1"><X className="w-4 h-4" /></button>
            </div>

            {step === 1 ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  {(['existing', 'new'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setClientMode(m)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        clientMode === m ? 'bg-black text-white' : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {m === 'existing' ? 'Existing Client' : 'Quick New Client'}
                    </button>
                  ))}
                </div>
                {clientMode === 'existing' ? (
                  <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.clientCode})</option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-2">
                    <input value={rawName} onChange={(e) => setRawName(e.target.value)} placeholder="Client / Contact Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
                    <input value={rawPhone} onChange={(e) => setRawPhone(e.target.value)} placeholder="Phone (+91...) *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full py-3 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                >
                  Next: Project Scope →
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={sourceCategoryId} onChange={(e) => setSourceCategoryId(e.target.value)} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                    {sourceCategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select value={salespersonId} onChange={(e) => setSalespersonId(e.target.value)} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                    <option value="">Unassigned</option>
                    {salespersons.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
                  </select>
                </div>
                <input type="number" value={opportunityValue} onChange={(e) => setOpportunityValue(e.target.value)} placeholder="Estimated Value (₹)" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
                <textarea rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Project scope / brief..." className="w-full p-3 rounded-xl border border-gray-200 text-xs" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setStep(1)} className="flex-1 py-3 rounded-xl border border-gray-300 text-xs font-bold cursor-pointer">← Back</button>
                  <button type="submit" disabled={saving} className="flex-1 py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">
                    {saving ? 'Saving...' : 'Create Enquiry'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
