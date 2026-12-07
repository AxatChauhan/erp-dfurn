'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Package,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import MilestoneWizardShell, { type WizardStepDef } from '@/components/ui/MilestoneWizardShell';

interface NewQuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newQuoteId: string) => void;
}

const STEPS: ReadonlyArray<WizardStepDef> = [
  { id: 0, title: 'Select Enquiry', label: '1. Enquiry' },
  { id: 1, title: 'Review Scope', label: '2. Scope' },
  { id: 2, title: 'Commercials', label: '3. Commercials' },
];

const PAGE_SIZE = 3;

export default function NewQuotationModal({
  isOpen,
  onClose,
  onCreated,
}: NewQuotationModalProps) {
  const [step, setStep] = useState(0);
  const [maxUnlocked, setMaxUnlocked] = useState(0);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [listPage, setListPage] = useState(0);
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 3 Commercial defaults
  const [gstApplicable, setGstApplicable] = useState<boolean>(true);
  const [discountType, setDiscountType] = useState<'none' | 'flat' | 'percent'>('none');
  const [discountVal, setDiscountVal] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setMaxUnlocked(0);
      setSearch('');
      setListPage(0);
      setSelectedEnquiryId(null);
      setErrorMsg(null);
      setGstApplicable(true);
      setDiscountType('none');
      setDiscountVal('');
      setLoading(true);
      fetch('/api/quotations/waiting-enquiries')
        .then((res) => res.json())
        .then((data) => {
          setEnquiries(Array.isArray(data.enquiries) ? data.enquiries : []);
        })
        .catch((err) => {
          console.error(err);
          toast.error('Failed to load waiting enquiries');
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = enquiries.filter((e) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const str = `${e.clientName} ${e.code} ${e.brief || ''}`.toLowerCase();
    return str.includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(listPage, totalPages - 1);
  const pagedEnquiries = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const selectedEnquiry = enquiries.find((e) => e.id === selectedEnquiryId) || null;

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 0 && !selectedEnquiry) {
      return 'Please select a qualified enquiry first.';
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    const next = Math.min(STEPS.length - 1, step + 1);
    setStep(next);
    setMaxUnlocked((prev) => Math.max(prev, next));
  };

  const handleBack = () => {
    setErrorMsg(null);
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleJumpStep = (targetIdx: number) => {
    if (targetIdx === step) return;
    if (targetIdx > maxUnlocked) {
      for (let s = 0; s < targetIdx; s++) {
        const err = validateStep(s);
        if (err) {
          setStep(s);
          setErrorMsg(err);
          return;
        }
      }
    }
    setErrorMsg(null);
    setStep(targetIdx);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < STEPS.length - 1) {
      handleNext();
      return;
    }
    if (!selectedEnquiry) {
      setStep(0);
      setErrorMsg('Please select a qualified enquiry first.');
      return;
    }

    try {
      setCreating(true);
      setErrorMsg(null);
      const res = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enquiryId: selectedEnquiry.id,
          gstApplicable,
          gstRatePct: gstApplicable ? 18 : 0,
          overallDiscountType: discountType === 'none' ? null : discountType,
          overallDiscountVal: discountType === 'none' ? 0 : Number(discountVal) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create quotation draft');
      }
      toast.success('Quotation draft started');
      onClose();
      onCreated(data.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating quotation');
    } finally {
      setCreating(false);
    }
  };

  const previewItems = Array.isArray(selectedEnquiry?.items) ? selectedEnquiry.items : [];

  return (
    <MilestoneWizardShell
      title="New Quotation"
      icon={FileText}
      steps={STEPS}
      step={step}
      maxUnlockedStep={maxUnlocked}
      isStepCompleted={(idx) =>
        idx < step || (idx <= maxUnlocked && idx !== step && !validateStep(idx))
      }
      onStepChange={handleJumpStep}
      onBack={handleBack}
      onNext={handleNext}
      onClose={onClose}
      onSubmit={handleSubmit}
      submitLabel={creating ? 'Creating Draft...' : 'Create Quotation Draft'}
      isSubmitting={creating}
      nextDisabled={step === 0 && (loading || enquiries.length === 0)}
      errorMsg={errorMsg}
      maxWidthClass="max-w-[620px]"
      bodyMinHeightClass="min-h-[256px]"
    >
      {/* STEP 0: SELECT ENQUIRY (PAGED, ZERO SCROLL) */}
      {step === 0 && (
        <div className="flex flex-col gap-3">
          {loading ? (
            <div className="py-12 text-center text-[13px] text-[#8B8778]">
              <Loader2 className="animate-spin inline mr-2" size={16} />
              <span>Loading qualified enquiries...</span>
            </div>
          ) : enquiries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCD5C8] bg-[#FAF8F5] py-10 px-5 text-center text-[12.5px] text-[#666258]">
              No qualified enquiry is waiting for a quotation. Qualify an enquiry first with a brief.
            </div>
          ) : (
            <>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A39B8B]" />
                <input
                  type="search"
                  autoFocus
                  placeholder="Search client, enquiry code, or brief..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setListPage(0);
                  }}
                  className="w-full h-[38px] pl-9 pr-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
                />
              </div>

              {pagedEnquiries.length === 0 ? (
                <div className="py-10 text-center text-[12.5px] text-[#8B8778]">
                  Nothing matches your search.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {pagedEnquiries.map((e) => {
                    const isSelected = selectedEnquiryId === e.id;
                    return (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          setSelectedEnquiryId(e.id);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#FAF8F5] border-[#000000] ring-1 ring-[#000000]'
                            : 'bg-white border-[#E5DFD3] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-bold text-[#000000] truncate">
                              {e.clientName}
                            </span>
                            {isSelected && (
                              <CheckCircle2 size={14} className="text-[#000000] shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#8B8778] truncate mt-0.5">
                            {e.code}
                            {e.salespersonName ? ` · ${e.salespersonName}` : ''}
                            {e.brief ? ` · ${e.brief.slice(0, 48)}${e.brief.length > 48 ? '...' : ''}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11.5px] font-bold text-[#111111]">
                            {e.itemsCount
                              ? `${e.itemsCount} product${e.itemsCount === 1 ? '' : 's'}`
                              : 'No products'}
                          </div>
                          {e.opportunityValue > 0 && (
                            <div className="text-[11px] font-mono text-[#666258]">
                              ₹{Math.round(e.opportunityValue).toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#8B8778] pt-1">
                  <span>
                    Page {safePage + 1} of {totalPages} ({filtered.length} enquiries)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 0}
                      onClick={() => setListPage((p) => Math.max(0, p - 1))}
                      className="p-1 rounded border border-[#DCD5C4] bg-white disabled:opacity-40 cursor-pointer"
                      aria-label="Previous enquiries page"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages - 1}
                      onClick={() => setListPage((p) => Math.min(totalPages - 1, p + 1))}
                      className="p-1 rounded border border-[#DCD5C4] bg-white disabled:opacity-40 cursor-pointer"
                      aria-label="Next enquiries page"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* STEP 1: REVIEW SCOPE */}
      {step === 1 && selectedEnquiry && (
        <div className="flex flex-col gap-3">
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-extrabold text-[#000000] truncate">
                {selectedEnquiry.clientName}
              </div>
              <div className="text-[11px] font-mono text-[#8B8778] truncate">
                {selectedEnquiry.code}
                {selectedEnquiry.salespersonName ? ` · ${selectedEnquiry.salespersonName}` : ''}
              </div>
            </div>
            {selectedEnquiry.opportunityValue > 0 && (
              <span className="px-2.5 py-1 rounded-md bg-[#000000] text-white text-[11.5px] font-bold shrink-0">
                Est. ₹{Math.round(selectedEnquiry.opportunityValue).toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <div className="px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] bg-white">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              Requirement Brief
            </div>
            <div className="text-[12.5px] text-[#222222] line-clamp-2">
              {selectedEnquiry.brief || 'No brief recorded on this enquiry.'}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B8778] mb-1.5">
              Inherited Scope Items ({previewItems.length})
            </div>
            {previewItems.length === 0 ? (
              <div className="px-3 py-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[12px] text-[#666258] flex items-center gap-2">
                <Package size={15} className="text-[#8B8778]" />
                <span>A starter modular line item will be initialized in the draft.</span>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {previewItems.slice(0, 3).map((it: any, idx: number) => (
                  <div
                    key={it.id || idx}
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] flex items-center justify-between gap-2 text-[12px]"
                  >
                    <span className="font-semibold text-[#111111] truncate">
                      {it.description || 'Custom Modular Unit'}
                    </span>
                    <span className="font-mono text-[#666258] shrink-0">
                      Qty {it.quantity || 1}
                    </span>
                  </div>
                ))}
                {previewItems.length > 3 && (
                  <div className="text-[11px] font-semibold text-[#666258] px-1">
                    + {previewItems.length - 3} more item(s) will be copied into the draft.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: COMMERCIAL DEFAULTS */}
      {step === 2 && selectedEnquiry && (
        <div className="flex flex-col gap-4">
          <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] text-[12px] font-semibold text-[#333333] truncate">
            {selectedEnquiry.clientName} · {selectedEnquiry.code} · {previewItems.length || 1} item(s)
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1.5">
              Tax / GST Mode
            </label>
            <div className="flex items-center gap-2">
              {[
                { val: true, label: '18% GST (Domestic India)' },
                { val: false, label: 'Zero Tax (Export / Exempt)' },
              ].map((opt) => {
                const active = gstApplicable === opt.val;
                return (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setGstApplicable(opt.val)}
                    className={`flex-1 h-[38px] px-3 rounded-lg border text-[12px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-white text-[#444444] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1.5">
              Initial Overall Discount (optional)
            </label>
            <div className="flex items-center gap-2">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'flat', label: 'Flat ₹' },
                  { id: 'percent', label: 'Percent %' },
                ] as const
              ).map((opt) => {
                const active = discountType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDiscountType(opt.id);
                      if (opt.id === 'none') setDiscountVal('');
                    }}
                    className={`flex-1 h-[38px] rounded-lg border text-[12px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-white text-[#444444] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {discountType !== 'none' && (
                <input
                  type="number"
                  min={0}
                  max={discountType === 'percent' ? 100 : undefined}
                  value={discountVal}
                  onChange={(e) => setDiscountVal(e.target.value)}
                  placeholder={discountType === 'percent' ? 'e.g. 5' : 'e.g. 15000'}
                  className="w-[140px] h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111] focus:outline-none focus:border-[#000000]"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </MilestoneWizardShell>
  );
}
