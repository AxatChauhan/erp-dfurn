'use client';

import React, { useState } from 'react';
import { Building2, Info, Plus, Trash2 } from 'lucide-react';
import { COUNTRIES, DEFAULT_COUNTRY_ISO2, findCountry } from '@/lib/countries';
import { Address, GSTIN_REGEX, blankAddress, emailIssue, isIndia, phoneIssue } from '@/lib/phone';
import MilestoneWizardShell, { type WizardStepDef } from '@/components/ui/MilestoneWizardShell';

interface ClientWizardModalProps {
  sourceCategories: { id: string; name: string }[];
  onClose: () => void;
  onCreated: (client: any) => void;
}

const STEPS: ReadonlyArray<WizardStepDef> = [
  { id: 0, title: 'Identity', label: '1. Identity' },
  { id: 1, title: 'Source', label: '2. Source' },
  { id: 2, title: 'Contact', label: '3. Contact' },
  { id: 3, title: 'Address', label: '4. Address' },
];

export default function ClientWizardModal({
  sourceCategories,
  onClose,
  onCreated,
}: ClientWizardModalProps) {
  const [step, setStep] = useState(0);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Identity
  const [type, setType] = useState<'Business' | 'Individual'>('Business');
  const [businessMode, setBusinessMode] = useState<'B2B' | 'B2B2C' | 'B2C'>('B2B');
  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [countryIso2, setCountryIso2] = useState('IN');
  const [gstin, setGstin] = useState('');

  // Step 2: Source
  const [sourceCategoryId, setSourceCategoryId] = useState('');
  const [sourceName, setSourceName] = useState('');

  // Step 3: Contact
  const [contactPerson, setContactPerson] = useState('');
  const [phones, setPhones] = useState<{ iso2: string; number: string }[]>([
    { iso2: 'IN', number: '' },
  ]);
  const [emails, setEmails] = useState<string[]>(['']);

  // Step 4: Address (tabbed to stay zero-scroll)
  const [addresses, setAddresses] = useState<Address[]>([blankAddress('India', true)]);
  const [activeAddrIdx, setActiveAddrIdx] = useState(0);

  const handleCountryChange = (iso2: string) => {
    setCountryIso2(iso2);
    const country = findCountry(iso2);
    setPhones((prev) => prev.map((p) => (!p.number.trim() ? { ...p, iso2 } : p)));
    setAddresses((prev) =>
      prev.map((a) => (!a.addressLine1.trim() ? { ...a, country: country?.name || 'India' } : a))
    );
  };

  const handleAddPhone = () => {
    if (phones.length >= 2) return;
    setPhones((prev) => [...prev, { iso2: countryIso2, number: '' }]);
  };

  const handleRemovePhone = (index: number) => {
    if (phones.length > 1) {
      setPhones((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handlePhoneChange = (index: number, field: 'iso2' | 'number', value: string) => {
    if (errorMsg) setErrorMsg(null);
    setPhones((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)));
  };

  const handleAddEmail = () => {
    if (emails.length >= 2) return;
    setEmails((prev) => [...prev, '']);
  };

  const handleRemoveEmail = (index: number) => {
    if (emails.length > 1) {
      setEmails((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleEmailChange = (index: number, val: string) => {
    if (errorMsg) setErrorMsg(null);
    setEmails((prev) => prev.map((e, i) => (i === index ? val : e)));
  };

  const handleAddAddress = () => {
    const country = findCountry(countryIso2);
    setAddresses((prev) => {
      const next = [...prev, blankAddress(country?.name || 'India', false)];
      setActiveAddrIdx(next.length - 1);
      return next;
    });
  };

  const handleRemoveAddress = (index: number) => {
    if (addresses.length > 1) {
      const remaining = addresses.filter((_, i) => i !== index);
      if (!remaining.some((a) => a.isBilling)) {
        remaining[0].isBilling = true;
      }
      setAddresses(remaining);
      setActiveAddrIdx((prev) => Math.max(0, Math.min(prev, remaining.length - 1)));
    }
  };

  const handleAddressChange = (index: number, field: keyof Address, val: any) => {
    if (errorMsg) setErrorMsg(null);
    setAddresses((prev) =>
      prev.map((a, i) => {
        if (i === index) return { ...a, [field]: val };
        if (field === 'isBilling' && val === true) return { ...a, isBilling: false };
        return a;
      })
    );
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 0) {
      if (type === 'Business' && companyName.trim().length < 2) {
        return 'Company name is required (at least 2 characters).';
      }
      if (type === 'Individual' && name.trim().length < 2) {
        return 'Full name is required (at least 2 characters).';
      }
      const cleanGst = gstin.trim().toUpperCase();
      if (cleanGst && !GSTIN_REGEX.test(cleanGst)) {
        return 'Enter a valid 15-character GSTIN or leave blank.';
      }
    } else if (targetStep === 2) {
      const validPhone = phones.some((p) => p.number.trim());
      if (!validPhone) {
        return 'At least one phone number is required.';
      }
      for (const p of phones) {
        if (!p.number.trim()) continue;
        const issue = phoneIssue(p.number, p.iso2);
        if (issue) return `Phone: ${issue}`;
      }
      for (const e of emails) {
        if (!e.trim()) continue;
        const issue = emailIssue(e);
        if (issue) return `Email: ${issue}`;
      }
    } else if (targetStep === 3) {
      for (let i = 0; i < addresses.length; i++) {
        const a = addresses[i];
        if (a.addressLine1.trim() && isIndia(a.country)) {
          if (!a.state?.trim()) return `Address ${i + 1}: State is required for India.`;
          if (!a.pincode?.trim()) return `Address ${i + 1}: Pincode is required for India.`;
        }
      }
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
    const nextStep = Math.min(STEPS.length - 1, step + 1);
    setStep(nextStep);
    setMaxUnlockedStep((prev) => Math.max(prev, nextStep));
  };

  const handleBack = () => {
    setErrorMsg(null);
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleJumpStep = (targetIdx: number) => {
    if (targetIdx === step) return;
    if (targetIdx > maxUnlockedStep) {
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

    for (let s = 0; s < STEPS.length; s++) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setErrorMsg(err);
        return;
      }
    }

    setSaving(true);
    setErrorMsg(null);

    const countryObj = findCountry(countryIso2) || findCountry(DEFAULT_COUNTRY_ISO2)!;
    const filledAddresses = addresses
      .filter((a) => a.addressLine1?.trim())
      .map((a, idx) => ({ ...a, isBilling: a.isBilling ?? idx === 0 }));

    const formattedPhones = phones
      .filter((p) => p.number.trim())
      .map((p) => {
        const raw = p.number.trim();
        if (raw.startsWith('+')) return raw;
        const c = findCountry(p.iso2);
        return `${c?.dialCode || '+91'} ${raw}`;
      });

    const payload = {
      type,
      businessMode,
      companyName: type === 'Business' ? companyName.trim() : undefined,
      contactPerson: type === 'Business' ? contactPerson.trim() : undefined,
      name: type === 'Individual' ? name.trim() : companyName.trim(),
      countryIso2: countryObj.iso2,
      country: countryObj.name,
      gstin: type === 'Business' && gstin.trim() ? gstin.trim().toUpperCase() : undefined,
      sourceCategoryId: sourceCategoryId || null,
      sourceName: sourceName.trim() || null,
      phones: formattedPhones,
      emails: emails.filter((em) => em.trim()),
      addresses: filledAddresses.length ? filledAddresses : undefined,
    };

    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save client');
      }
      onCreated(data);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating client');
    } finally {
      setSaving(false);
    }
  };

  const displayName = (type === 'Business' ? companyName : name).trim() || 'Client';
  const primaryPhone = phones[0]?.number.trim() || 'No phone';
  const currentAddr = addresses[activeAddrIdx] || addresses[0];

  return (
    <MilestoneWizardShell
      title="New Client"
      icon={Building2}
      steps={STEPS}
      step={step}
      maxUnlockedStep={maxUnlockedStep}
      isStepCompleted={(idx) =>
        idx < step || (idx <= maxUnlockedStep && idx !== step && !validateStep(idx))
      }
      onStepChange={handleJumpStep}
      onBack={handleBack}
      onNext={handleNext}
      onClose={onClose}
      onSubmit={handleSubmit}
      submitLabel={saving ? 'Saving...' : 'Save Client'}
      isSubmitting={saving}
      errorMsg={errorMsg}
      maxWidthClass="max-w-[600px]"
      bodyMinHeightClass="min-h-[248px]"
    >
      {/* STEP 0: IDENTITY */}
      {step === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1.5">
              Client Type *
            </label>
            <div className="flex items-center gap-2">
              {(['Business', 'Individual'] as const).map((t) => {
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setType(t);
                      setBusinessMode(t === 'Individual' ? 'B2C' : 'B2B');
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className={`flex-1 h-[38px] rounded-lg border text-[12.5px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-white text-[#444444] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1.5">
              <span>Business Mode *</span>
              <span title="B2B for business, B2C for individual direct, B2B2C for retail distributors">
                <Info size={12} className="text-[#8B8778]" />
              </span>
            </label>
            <div className="flex items-center gap-1.5">
              {(['B2B', 'B2B2C', 'B2C'] as const).map((m) => {
                const active = businessMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBusinessMode(m)}
                    className={`flex-1 h-[38px] rounded-lg border text-[12px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-white text-[#444444] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              {type === 'Business' ? 'Company Name *' : 'Full Name *'}
            </label>
            <input
              type="text"
              autoFocus
              value={type === 'Business' ? companyName : name}
              onChange={(e) => {
                if (type === 'Business') setCompanyName(e.target.value);
                else setName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={type === 'Business' ? 'e.g. Acme Corporation' : 'e.g. Rajesh Kumar'}
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-semibold text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Country *
            </label>
            <select
              value={countryIso2}
              onChange={(e) => handleCountryChange(e.target.value)}
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-medium text-[#111111] bg-white focus:outline-none focus:border-[#000000]"
            >
              {COUNTRIES.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name} ({c.dialCode})
                </option>
              ))}
            </select>
          </div>

          {type === 'Business' && (
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                GSTIN (optional)
              </label>
              <input
                type="text"
                maxLength={15}
                value={gstin}
                onChange={(e) => {
                  setGstin(e.target.value.toUpperCase());
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="e.g. 24AABCU9603R1ZM"
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono uppercase text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>
          )}
        </div>
      )}

      {/* STEP 1: SOURCE */}
      {step === 1 && (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-2">
              Acquisition Source
            </label>
            <div className="flex flex-wrap gap-2">
              {sourceCategories.map((s) => {
                const isSelected = sourceCategoryId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSourceCategoryId(isSelected ? '' : s.id)}
                    className={`px-3.5 py-2 rounded-lg border text-[12px] font-bold cursor-pointer transition-colors ${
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

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Referred By / Campaign Note (optional)
            </label>
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="Person, architect, or partner company (optional)"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>
        </div>
      )}

      {/* STEP 2: CONTACT */}
      {step === 2 && (
        <div className="flex flex-col gap-3">
          {type === 'Business' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Primary Contact Person
              </label>
              <input
                type="text"
                autoFocus
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Point of contact name"
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#666258]">
                Phone Number *
              </label>
              {phones.length < 2 && (
                <button
                  type="button"
                  onClick={handleAddPhone}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#000000] hover:text-[#FF7700] cursor-pointer bg-transparent border-none p-0"
                >
                  <Plus size={12} />
                  <span>Add 2nd Phone</span>
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {phones.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={p.iso2}
                    onChange={(e) => handlePhoneChange(idx, 'iso2', e.target.value)}
                    className="h-[38px] px-2 rounded-lg border border-[#DCD5C4] text-[12px] font-mono bg-white text-[#111111] focus:outline-none focus:border-[#000000] shrink-0"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.iso2} value={c.iso2}>
                        {c.iso2} {c.dialCode}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoFocus={type !== 'Business' && idx === 0}
                    value={p.number}
                    onChange={(e) => handlePhoneChange(idx, 'number', e.target.value)}
                    placeholder="Phone number"
                    className="flex-1 h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111] focus:outline-none focus:border-[#000000]"
                  />
                  {phones.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePhone(idx)}
                      aria-label="Remove phone"
                      className="h-[38px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#666258]">
                Work Email (optional)
              </label>
              {emails.length < 2 && (
                <button
                  type="button"
                  onClick={handleAddEmail}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#000000] hover:text-[#FF7700] cursor-pointer bg-transparent border-none p-0"
                >
                  <Plus size={12} />
                  <span>Add 2nd Email</span>
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {emails.map((em, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="email"
                    value={em}
                    onChange={(ev) => handleEmailChange(idx, ev.target.value)}
                    placeholder="name@company.com"
                    className="flex-1 h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
                  />
                  {emails.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveEmail(idx)}
                      aria-label="Remove email"
                      className="h-[38px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: ADDRESS */}
      {step === 3 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] text-[12px] font-semibold text-[#333333] truncate max-w-[360px]">
              {displayName} · {businessMode} · {primaryPhone}
            </div>
            <div className="flex items-center gap-1.5">
              {addresses.map((addr, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveAddrIdx(idx)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                    activeAddrIdx === idx
                      ? 'bg-[#000000] text-white border-[#000000]'
                      : 'bg-white text-[#555555] border-[#DCD5C4]'
                  }`}
                >
                  {addr.isBilling ? `Addr ${idx + 1} · Billing` : `Addr ${idx + 1}`}
                </button>
              ))}
              {addresses.length < 3 && (
                <button
                  type="button"
                  onClick={handleAddAddress}
                  className="px-2 py-1 rounded-md text-[11px] font-bold border border-dashed border-[#C9C2B0] text-[#555555] hover:border-[#000000] cursor-pointer"
                >
                  + Addr
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Address Line 1
              </label>
              <input
                type="text"
                autoFocus
                value={currentAddr.addressLine1}
                onChange={(e) => handleAddressChange(activeAddrIdx, 'addressLine1', e.target.value)}
                placeholder="Building, Street, Landmark"
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Line 2 (optional)
              </label>
              <input
                type="text"
                value={currentAddr.addressLine2 || ''}
                onChange={(e) => handleAddressChange(activeAddrIdx, 'addressLine2', e.target.value)}
                placeholder="Suite, unit, floor"
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                City
              </label>
              <input
                type="text"
                value={currentAddr.city || ''}
                onChange={(e) => handleAddressChange(activeAddrIdx, 'city', e.target.value)}
                placeholder="City"
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                {isIndia(currentAddr.country) ? 'State *' : 'State / Province'}
              </label>
              <input
                type="text"
                value={currentAddr.state || ''}
                onChange={(e) => handleAddressChange(activeAddrIdx, 'state', e.target.value)}
                placeholder="State"
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                {isIndia(currentAddr.country) ? 'Pincode *' : 'Postal Code'}
              </label>
              <input
                type="text"
                value={currentAddr.pincode || ''}
                onChange={(e) => handleAddressChange(activeAddrIdx, 'pincode', e.target.value)}
                placeholder={isIndia(currentAddr.country) ? '6 digits' : 'Postal code'}
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111] focus:outline-none focus:border-[#000000]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Country
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={currentAddr.country}
                  onChange={(e) => handleAddressChange(activeAddrIdx, 'country', e.target.value)}
                  className="flex-1 h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] bg-white text-[#111111] focus:outline-none focus:border-[#000000]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.iso2} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {addresses.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveAddress(activeAddrIdx)}
                    aria-label="Remove address"
                    className="h-[38px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {addresses.length > 1 && (
            <label className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-[#444444] cursor-pointer">
              <input
                type="radio"
                name="billingSelect"
                checked={currentAddr.isBilling}
                onChange={() => handleAddressChange(activeAddrIdx, 'isBilling', true)}
                className="accent-black"
              />
              <span>Use Address {activeAddrIdx + 1} as Primary Billing Address</span>
            </label>
          )}
        </div>
      )}
    </MilestoneWizardShell>
  );
}
