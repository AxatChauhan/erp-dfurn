'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeQuoteStatus } from '@/lib/quotations/quoteService';
import { useMobileApp } from '../MobileAppContext';
import MobileQuotationCard from './components/MobileQuotationCard';
import MobileQuotationDetailSheet from './components/MobileQuotationDetailSheet';

interface MobileQuotationsClientProps {
  initialQuotations: any[];
  salespersons: any[];
  waitingEnquiries?: Array<{ id: string; enquiryNumber: string; clientName: string }>;
  userRole: string;
}

const BUCKETS = ['All', 'Draft', 'To Approve', 'Approved', 'Sent', 'Won', 'Lost'] as const;

export default function MobileQuotationsClient({
  initialQuotations,
  waitingEnquiries = [],
  userRole,
}: MobileQuotationsClientProps) {
  const { can } = useMobileApp();
  const canEdit = can('quotations.edit');
  const canApprove = can('quotations.approve') || userRole === 'SUPER_ADMIN';

  const [quotations, setQuotations] = useState<any[]>(initialQuotations || []);
  const [search, setSearch] = useState('');
  const [filterBucket, setFilterBucket] = useState<string>('All');
  const [selectedQuotation, setSelectedQuotation] = useState<any | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [selEnquiryId, setSelEnquiryId] = useState(waitingEnquiries[0]?.id || '');
  const [saving, setSaving] = useState(false);

  const filteredQuotations = useMemo(() => {
    return quotations.filter((q) => {
      const status = normalizeQuoteStatus(q.status);

      if (filterBucket === 'Draft') {
        if (status !== 'Draft') return false;
      } else if (filterBucket === 'To Approve') {
        if (status !== 'Admin Approval Required' && status !== 'Verification Required') return false;
      } else if (filterBucket === 'Approved') {
        if (status !== 'Approved') return false;
      } else if (filterBucket === 'Sent') {
        if (status !== 'Sent' && status !== 'Followup Needed') return false;
      } else if (filterBucket === 'Won') {
        if (status !== 'Converted') return false;
      } else if (filterBucket === 'Lost') {
        if (status !== 'Not Approved' && status !== 'Not Converted') return false;
      }

      if (search.trim()) {
        const query = search.toLowerCase();
        const code = (q.quotationNumber || q.code || '').toLowerCase();
        const clientName = (q.client?.name || q.clientName || '').toLowerCase();
        if (!code.includes(query) && !clientName.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [quotations, filterBucket, search]);

  const reloadList = async () => {
    const res = await fetch('/api/quotations', { cache: 'no-store' });
    const data = await res.json();
    if (Array.isArray(data?.quotations)) {
      setQuotations(data.quotations);
      if (selectedQuotation) {
        const refreshed = data.quotations.find((q: any) => q.id === selectedQuotation.id);
        if (refreshed) setSelectedQuotation(refreshed);
      }
    }
  };

  const handleUpdated = (updated: any) => {
    if (!updated) {
      setSelectedQuotation(null);
      reloadList();
      return;
    }
    setQuotations((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    setSelectedQuotation(updated);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selEnquiryId) return;
    setSaving(true);
    try {
      const res = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enquiryId: selEnquiryId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create quotation.');
        return;
      }
      toast.success('Draft quotation initialized.');
      setCreateOpen(false);
      await reloadList();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quotes by number or client..."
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
        {canEdit && waitingEnquiries.length > 0 && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 px-3.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        )}
      </div>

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
        <span>Showing {filteredQuotations.length} quotations</span>
        <span>{filterBucket === 'All' ? 'All Statuses' : filterBucket}</span>
      </div>

      {filteredQuotations.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-gray-200 mt-2">
          <p className="text-xs font-semibold text-gray-700 mb-1">No quotations found</p>
          <p className="text-[11px] text-gray-400">
            {search ? 'Try clearing your search query' : 'Quotations are generated from qualified enquiries'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredQuotations.map((quote) => (
            <MobileQuotationCard
              key={quote.id}
              quotation={quote}
              onSelect={(item) => setSelectedQuotation(item)}
            />
          ))}
        </div>
      )}

      {selectedQuotation && (
        <MobileQuotationDetailSheet
          quotation={selectedQuotation}
          onClose={() => setSelectedQuotation(null)}
          onUpdate={handleUpdated}
          onReload={reloadList}
          userRole={userRole}
          canEdit={canEdit}
          canApprove={canApprove}
        />
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Create Quotation from Qualified Enquiry</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1"><X className="w-4 h-4" /></button>
            </div>
            <select value={selEnquiryId} onChange={(e) => setSelEnquiryId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required>
              {waitingEnquiries.map((e) => (
                <option key={e.id} value={e.id}>{e.enquiryNumber} · {e.clientName}</option>
              ))}
            </select>
            <button type="submit" disabled={saving} className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">
              {saving ? 'Creating...' : 'Create Draft Quotation'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
