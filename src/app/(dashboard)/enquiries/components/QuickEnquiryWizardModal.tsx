'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Info,
  MessageCircle,
  Minus,
  Package,
  Paperclip,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { COUNTRIES, DEFAULT_COUNTRY_ISO2, findCountry } from '@/lib/countries';
import { toast } from 'sonner';
import ProductCatalogPickerModal, {
  SelectedProductItem,
} from '@/components/products/ProductCatalogPickerModal';
import MilestoneWizardShell, { type WizardStepDef } from '@/components/ui/MilestoneWizardShell';

interface QuickEnquiryWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  clients: Array<{
    id: string;
    name: string;
    displayName?: string;
    clientType?: string;
    phones?: string[];
    phoneDetails?: any[];
    countryIso2?: string;
    emails?: string[];
  }>;
  categories: Array<{ id: string; name: string; code?: string }>;
  sourceCategories: Array<{ id: string; name: string }>;
  salespersons: Array<{ id: string; name: string; employeeCode?: string; role?: string }>;
}

const STEPS: ReadonlyArray<WizardStepDef> = [
  { id: 0, title: 'Client', label: '1. Client' },
  { id: 1, title: 'Interest', label: '2. Interest' },
  { id: 2, title: 'Scope', label: '3. Scope' },
  { id: 3, title: 'Source & Assign', label: '4. Source' },
];

const ATTACH_EXTENSIONS = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'svg',
  'dwg',
  'dxf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
];
const ATTACH_MAX_BYTES = 20 * 1024 * 1024;

const APPROX_PHONE_DIGITS: Record<string, number> = {
  IN: 10, AE: 9, US: 10, CA: 10, GB: 10, SA: 9, SG: 8, AU: 9,
  DE: 11, FR: 9, NL: 9, IT: 10, ES: 9, ZA: 9, NG: 10, KE: 9,
  EG: 10, QA: 8, KW: 8, OM: 8, BH: 8, NP: 10, BD: 10, LK: 9,
  PK: 10, MY: 9, ID: 10, TH: 9, PH: 10, VN: 9, CN: 11, JP: 10,
  KR: 10, HK: 8, NZ: 9, BR: 11, MX: 10, RU: 10, TR: 10, CH: 9,
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extOf(filename: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(filename || '');
  return m ? m[1].toLowerCase() : '';
}

export default function QuickEnquiryWizardModal({
  isOpen,
  onClose,
  onCreated,
  clients,
  categories,
  sourceCategories,
  salespersons,
}: QuickEnquiryWizardModalProps) {
  const [slide, setSlide] = useState(0);
  const [unlocked, setUnlocked] = useState(0);

  // Step 1: Client
  const [clientQuery, setClientQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [creatingNewClient, setCreatingNewClient] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [clientType, setClientType] = useState<'BUSINESS' | 'INDIVIDUAL'>('INDIVIDUAL');
  const [countryIso2, setCountryIso2] = useState<string>(DEFAULT_COUNTRY_ISO2);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Step 2: Interest
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [brief, setBrief] = useState<string>('');

  // Step 3: Scope & Files
  const [scopedItems, setScopedItems] = useState<SelectedProductItem[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);

  // Step 4: Source & Salesperson
  const [selectedSourceCategoryId, setSelectedSourceCategoryId] = useState<string>('');
  const [sourceName, setSourceName] = useState('');
  const [selectedSalespersonId, setSelectedSalespersonId] = useState<string>('');

  // Validation & Submit
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailWarn, setEmailWarn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitStatusText, setSubmitStatusText] = useState('Create Enquiry');

  const comboRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSlide(0);
      setUnlocked(0);
      setClientQuery('');
      setSelectedClientId(null);
      setCreatingNewClient(false);
      setDropdownOpen(false);
      setClientType('INDIVIDUAL');
      setCountryIso2(DEFAULT_COUNTRY_ISO2);
      setPhone('');
      setEmail('');
      setSelectedCategoryId('');
      setBrief('');
      setSelectedSourceCategoryId('');
      setSourceName('');
      const myEmployeeId =
        typeof document !== 'undefined'
          ? document.cookie.match(/(?:^|;\s*)employee_id=([^;]+)/)?.[1]
          : null;
      const defaultSp =
        myEmployeeId && salespersons.some((s) => s.id === myEmployeeId)
          ? myEmployeeId
          : salespersons.length > 0
          ? salespersons[0].id
          : '';
      setSelectedSalespersonId(defaultSp);
      setPendingFiles([]);
      setScopedItems([]);
      setPickerOpen(false);
      setErrorMsg(null);
      setEmailWarn(false);
      setSubmitting(false);
      setSubmitStatusText('Create Enquiry');
    }
  }, [isOpen, salespersons]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isOpen) return null;

  const filteredClients = clients
    .filter((c) => {
      const q = clientQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        (c.name || c.displayName || '').toLowerCase().includes(q) ||
        (c.phones && c.phones.some((p) => p.toLowerCase().includes(q)))
      );
    })
    .slice(0, 6);

  const handleSelectClient = (c: any) => {
    setSelectedClientId(c.id);
    setCreatingNewClient(false);
    setClientQuery(c.displayName || c.name);
    setDropdownOpen(false);
    setErrorMsg(null);

    if (c.clientType) {
      setClientType(
        c.clientType === 'BUSINESS' || c.clientType === 'Business' ? 'BUSINESS' : 'INDIVIDUAL'
      );
    }

    const firstPhone = c.phones && c.phones[0] ? c.phones[0] : '';
    if (firstPhone) {
      const matchCountry = COUNTRIES.find((country) => firstPhone.startsWith(country.dialCode));
      if (matchCountry) {
        setCountryIso2(matchCountry.iso2);
        setPhone(firstPhone.slice(matchCountry.dialCode.length).trim());
      } else {
        setPhone(firstPhone);
      }
    }
    if (c.countryIso2) setCountryIso2(c.countryIso2);
    if (c.emails && c.emails[0]) setEmail(c.emails[0]);
  };

  const handleStartNewClient = () => {
    setSelectedClientId(null);
    setCreatingNewClient(true);
    setDropdownOpen(false);
    setClientQuery('');
  };

  const validatePhoneString = (val: string, iso: string): string | null => {
    const trimmed = val.trim();
    const digits = APPROX_PHONE_DIGITS[iso];
    const country = findCountry(iso) || findCountry(DEFAULT_COUNTRY_ISO2);

    if (!trimmed) return 'Client phone is required.';
    if (trimmed.startsWith('0')) {
      return 'Remove the leading 0 and enter the local number only.';
    }
    if (
      country &&
      trimmed.startsWith(country.dialCode.replace('+', '')) &&
      digits &&
      trimmed.length > digits
    ) {
      return "Don't include the country code; it's already set.";
    }
    if (digits && trimmed.replace(/\D/g, '').length !== digits) {
      return `Phone should be ${digits} digits for ${country?.name || iso}.`;
    }
    return null;
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 0) {
      if (!clientQuery.trim()) return 'Client name is required.';
      const pErr = validatePhoneString(phone, countryIso2);
      if (pErr) return pErr;
    } else if (targetStep === 1) {
      if (!selectedCategoryId) return 'Please select a category interest.';
    } else if (targetStep === 3) {
      if (!selectedSalespersonId) return 'Salesperson is required.';
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(slide);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    const next = Math.min(STEPS.length - 1, slide + 1);
    setSlide(next);
    setUnlocked((prev) => Math.max(prev, next));
  };

  const handleBack = () => {
    setErrorMsg(null);
    setSlide((prev) => Math.max(0, prev - 1));
  };

  const handleJumpStep = (targetIdx: number) => {
    if (targetIdx === slide) return;
    if (targetIdx > unlocked) {
      for (let s = 0; s < targetIdx; s++) {
        const err = validateStep(s);
        if (err) {
          setSlide(s);
          setErrorMsg(err);
          return;
        }
      }
    }
    setErrorMsg(null);
    setSlide(targetIdx);
  };

  const handleFilesPicked = (fileList: FileList | null) => {
    if (!fileList) return;
    const added: File[] = [];
    const rejected: string[] = [];

    Array.from(fileList).forEach((file) => {
      const ext = extOf(file.name);
      if (!ATTACH_EXTENSIONS.includes(ext)) {
        rejected.push(`${file.name} (unsupported format)`);
        return;
      }
      if (file.size > ATTACH_MAX_BYTES) {
        rejected.push(`${file.name} (exceeds 20 MB)`);
        return;
      }
      added.push(file);
    });

    if (rejected.length > 0) {
      toast.error(`Skipped: ${rejected.join(', ')}`);
    }
    if (added.length > 0) {
      setPendingFiles((prev) => [...prev, ...added]);
    }
  };

  const removeFile = (idx: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (slide < STEPS.length - 1) {
      handleNext();
      return;
    }

    for (let s = 0; s < STEPS.length; s++) {
      const err = validateStep(s);
      if (err) {
        setSlide(s);
        setErrorMsg(err);
        return;
      }
    }

    setErrorMsg(null);
    setSubmitting(true);
    setSubmitStatusText('Creating...');

    try {
      const totalOpp = scopedItems.reduce(
        (acc, it) => acc + (it.total || it.quantity * it.unitPrice),
        0
      );

      const payload = {
        clientId: selectedClientId || undefined,
        clientName: clientQuery.trim(),
        clientType,
        clientPhone: phone.trim(),
        clientCountry: countryIso2,
        clientEmail: email.trim() || undefined,
        categoryId: selectedCategoryId,
        brief: brief.trim() || undefined,
        sourceCategoryId: selectedSourceCategoryId || undefined,
        sourceName: sourceName.trim() || undefined,
        salespersonId: selectedSalespersonId,
        items: scopedItems.length > 0 ? scopedItems : undefined,
        opportunityValue: totalOpp > 0 ? totalOpp : undefined,
      };

      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create enquiry');
      }

      const createdEnquiryId = data.enquiry.id;
      const baseMsg = data.clientWasExisting
        ? 'Enquiry created and linked to existing client'
        : 'Enquiry created with new client';

      if (pendingFiles.length > 0) {
        setSubmitStatusText('Uploading files...');
        let ok = 0;
        let failed = 0;

        for (const file of pendingFiles) {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('stage', 'Enquiry');

          try {
            const upRes = await fetch(`/api/enquiries/${createdEnquiryId}/files`, {
              method: 'POST',
              body: fd,
            });
            if (upRes.ok) ok++;
            else failed++;
          } catch {
            failed++;
          }
        }

        if (failed > 0) {
          toast.error(`${baseMsg}. ${ok} of ${pendingFiles.length} files attached, ${failed} failed.`);
        } else {
          toast.success(`${baseMsg}. ${ok} file${ok === 1 ? '' : 's'} attached.`);
        }
      } else {
        toast.success(baseMsg);
      }

      onClose();
      onCreated();
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred');
      setSubmitting(false);
      setSubmitStatusText('Create Enquiry');
    }
  };

  const selectedCatName = categories.find((c) => c.id === selectedCategoryId)?.name || 'Category';
  const totalOppValue = scopedItems.reduce(
    (acc, it) => acc + (it.total || it.quantity * it.unitPrice),
    0
  );

  return (
    <>
      <MilestoneWizardShell
        title="Quick Enquiry"
        icon={ClipboardList}
        steps={STEPS}
        step={slide}
        maxUnlockedStep={unlocked}
        isStepCompleted={(idx) =>
          idx < slide || (idx <= unlocked && idx !== slide && !validateStep(idx))
        }
        onStepChange={handleJumpStep}
        onBack={handleBack}
        onNext={handleNext}
        onClose={onClose}
        onSubmit={handleSubmit}
        submitLabel={submitStatusText}
        isSubmitting={submitting}
        errorMsg={errorMsg}
        maxWidthClass="max-w-[620px]"
        bodyMinHeightClass="min-h-[256px]"
      >
        {/* STEP 0: CLIENT */}
        {slide === 0 && (
          <div className="flex flex-col gap-3">
            <div ref={comboRef} className="relative">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#666258]">
                  Client Name *
                </label>
                {selectedClientId && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534]">
                    <Save size={11} /> Linked Existing Client
                  </span>
                )}
                {creatingNewClient && (
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingNewClient(false);
                      setClientQuery('');
                      setDropdownOpen(true);
                    }}
                    className="text-[11px] font-bold text-[#FF7700] underline cursor-pointer bg-transparent border-none p-0"
                  >
                    Search Existing Instead
                  </button>
                )}
              </div>

              <input
                type="text"
                autoFocus
                placeholder="Search existing client or type a new name"
                value={clientQuery}
                onFocus={() => {
                  if (!creatingNewClient) setDropdownOpen(true);
                }}
                onChange={(e) => {
                  setClientQuery(e.target.value);
                  if (selectedClientId) setSelectedClientId(null);
                  setDropdownOpen(true);
                  if (errorMsg) setErrorMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && dropdownOpen) {
                    e.stopPropagation();
                    setDropdownOpen(false);
                  }
                }}
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-semibold text-[#111111] focus:outline-none focus:border-[#000000]"
              />

              {dropdownOpen && !creatingNewClient && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#E5DFD3] rounded-xl shadow-xl z-30 max-h-[190px] overflow-y-auto">
                  <button
                    type="button"
                    onClick={handleStartNewClient}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left text-[12.5px] font-bold text-[#FF7700] border-b border-[#F0EBE1] bg-[#FAF8F5] hover:bg-[#FFF5EB] cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>+ Create New Client Inline</span>
                  </button>
                  {filteredClients.length > 0 ? (
                    filteredClients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectClient(c)}
                        className="w-full flex items-center justify-between px-3 py-2 text-left text-[12.5px] hover:bg-[#FAF8F5] cursor-pointer bg-white border-none"
                      >
                        <span className="font-semibold text-[#111111] truncate">
                          {c.displayName || c.name}
                        </span>
                        <span className="text-[11.5px] font-mono text-[#8B8778] shrink-0">
                          {(c.phones && c.phones[0]) || '–'}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-2.5 text-center text-[12px] text-[#8B8778]">
                      {clients.length ? 'No matching clients' : 'No existing clients yet'}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                  <span>Client Type *</span>
                  <span title="Select Business for B2B organizations or Individual for direct buyers">
                    <Info size={12} className="text-[#8B8778]" />
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  {(['BUSINESS', 'INDIVIDUAL'] as const).map((t) => {
                    const active = clientType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setClientType(t)}
                        className={`flex-1 h-[38px] rounded-lg border text-[12px] font-bold cursor-pointer ${
                          active
                            ? 'bg-[#000000] text-white border-[#000000]'
                            : 'bg-white text-[#444444] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        {t === 'BUSINESS' ? 'Business' : 'Individual'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                  Work Email (optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    const trimmed = e.target.value.trim();
                    setEmailWarn(Boolean(trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)));
                  }}
                  placeholder="Optional"
                  className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
                />
                {emailWarn && (
                  <div className="text-[11px] text-[#B85C00] mt-0.5">
                    Double check email format.
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                  Country *
                </label>
                <select
                  value={countryIso2}
                  onChange={(e) => {
                    setCountryIso2(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] bg-white text-[#111111] focus:outline-none focus:border-[#000000]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.iso2} value={c.iso2}>
                      {c.name} ({c.dialCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                  Client Phone *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Local number (no leading 0)"
                  className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111] focus:outline-none focus:border-[#000000]"
                />
                <div className="flex items-center gap-1 text-[11px] text-[#3B6D11] mt-1">
                  <MessageCircle size={11} />
                  <span>Prefer WhatsApp number if available</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: INTEREST */}
        {slide === 1 && (
          <div className="flex flex-col gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-2">
                Category Interest *
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const isSelected = selectedCategoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(c.id);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className={`px-3.5 py-2 rounded-lg border text-[12.5px] font-bold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#000000] text-white border-[#000000]'
                          : 'bg-white text-[#333333] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Requirement Brief (optional)
              </label>
              <textarea
                rows={2}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="Workstations, cabins, conference table, timeline, or floor area..."
                className="w-full p-2.5 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>
          </div>
        )}

        {/* STEP 2: SCOPE & FILES (ZERO-SCROLL) */}
        {slide === 2 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-bold text-[#111111]">
                  Catalog Scope ({scopedItems.length} item{scopedItems.length === 1 ? '' : 's'})
                </div>
                <div className="text-[11px] text-[#8B8778]">
                  Optional modular models auto-calculate estimated deal value.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1.5 h-[34px] px-3.5 rounded-lg bg-[#000000] text-white text-[12px] font-bold cursor-pointer border-none shrink-0"
              >
                <Plus size={13} />
                <span>Pick Products</span>
              </button>
            </div>

            {scopedItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DCD5C8] bg-[#FAF8F5] py-5 px-4 text-center">
                <Package size={24} className="mx-auto text-[#A39B8B] mb-1.5" />
                <div className="text-[12.5px] font-semibold text-[#333333]">
                  No catalog items attached yet
                </div>
                <div className="text-[11px] text-[#8B8778] mt-0.5">
                  Skip with Continue for general enquiries or pick items above.
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {scopedItems.slice(0, 2).map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-bold text-[#111111] truncate">
                        {it.name}
                      </div>
                      <div className="text-[10.5px] font-mono text-[#8B8778] truncate">
                        {it.code} · ₹{it.unitPrice.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 bg-white border border-[#DCD5C8] rounded-md px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...scopedItems];
                          if (next[idx].quantity > 1) {
                            next[idx].quantity -= 1;
                            next[idx].total = next[idx].quantity * next[idx].unitPrice;
                            setScopedItems(next);
                          } else {
                            setScopedItems(scopedItems.filter((_, i) => i !== idx));
                          }
                        }}
                        className="p-0.5 bg-transparent border-none cursor-pointer"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="text-[12px] font-bold min-w-[18px] text-center">
                        {it.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...scopedItems];
                          next[idx].quantity += 1;
                          next[idx].total = next[idx].quantity * next[idx].unitPrice;
                          setScopedItems(next);
                        }}
                        className="p-0.5 bg-transparent border-none cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScopedItems(scopedItems.filter((_, i) => i !== idx))}
                      className="text-[#A39B8B] hover:text-[#B91C1C] bg-transparent border-none cursor-pointer p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                {scopedItems.length > 2 && (
                  <div className="text-[11px] font-semibold text-[#666258] px-1">
                    + {scopedItems.length - 2} more product(s) scoped · Est. ₹
                    {totalOppValue.toLocaleString('en-IN')}
                  </div>
                )}
              </div>
            )}

            {/* Compact Attachment Strip */}
            <div className="pt-1 border-t border-[#F0ECE4]">
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.svg,.dwg,.dxf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                className="hidden"
                onChange={(e) => {
                  handleFilesPicked(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-lg bg-[#FAF8F5] border border-[#DCD5C4] text-[12px] font-bold text-[#333333] hover:bg-[#F0ECE4] cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Attach Files (Drawings / PDF)</span>
                </button>
                {pendingFiles.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {pendingFiles.slice(0, 2).map((f, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#FAF8F5] border border-[#E5DFD3] text-[11px] font-semibold text-[#333333] max-w-[170px]"
                      >
                        <Paperclip size={11} className="text-[#8B8778] shrink-0" />
                        <span className="truncate">{f.name}</span>
                        <span className="text-[#8B8778] shrink-0">({formatFileSize(f.size)})</span>
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          className="text-[#8B8778] hover:text-[#000000] bg-transparent border-none cursor-pointer p-0"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                    {pendingFiles.length > 2 && (
                      <span className="text-[11px] font-bold text-[#666258]">
                        +{pendingFiles.length - 2} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: SOURCE & ASSIGN */}
        {slide === 3 && (
          <div className="flex flex-col gap-3.5">
            <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] text-[12px] font-semibold text-[#333333] truncate">
              {clientQuery.trim()} · {selectedCatName} · {scopedItems.length} item(s)
              {pendingFiles.length > 0 ? ` · ${pendingFiles.length} file(s)` : ''}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1.5">
                Source Category
              </label>
              <div className="flex flex-wrap gap-1.5">
                {sourceCategories.map((s) => {
                  const isSelected = selectedSourceCategoryId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSourceCategoryId(isSelected ? '' : s.id)}
                      className={`px-3 py-1.5 rounded-lg border text-[12px] font-bold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#000000] text-white border-[#000000]'
                          : 'bg-white text-[#444444] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                  Source Name / Ref (optional)
                </label>
                <input
                  type="text"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="Campaign or referrer"
                  className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                  Salesperson *
                </label>
                <select
                  value={selectedSalespersonId}
                  onChange={(e) => {
                    setSelectedSalespersonId(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] bg-white text-[#111111] focus:outline-none focus:border-[#000000]"
                >
                  <option value="">Select Salesperson...</option>
                  {salespersons.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} {sp.employeeCode ? `(${sp.employeeCode})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </MilestoneWizardShell>

      <ProductCatalogPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelectProduct={(item) => {
          setScopedItems((prev) => [...prev, item]);
        }}
        initialCategoryId={selectedCategoryId}
        title="Scope Products for Enquiry"
        subtitle="Choose modular furniture models from the factory catalog."
        actionButtonText="Add to Scope"
      />
    </>
  );
}
