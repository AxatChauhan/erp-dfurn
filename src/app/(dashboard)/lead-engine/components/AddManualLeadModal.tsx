'use client';

import React, { useState } from 'react';
import { Building2, Plus, Star } from 'lucide-react';
import { LEAD_CATEGORIES, ZONES, getSegmentForCategory } from '@/lib/lead-engine/config';
import MilestoneWizardShell, { type WizardStepDef } from '@/components/ui/MilestoneWizardShell';
import { LeadItem, SalespersonOption } from './leadHelpers';

interface AddManualLeadModalProps {
  salespersons: SalespersonOption[];
  onClose: () => void;
  onCreated: (lead: LeadItem) => void;
}

const STEPS: ReadonlyArray<WizardStepDef> = [
  { id: 0, title: 'Account', label: '1. Account' },
  { id: 1, title: 'Contact', label: '2. Contact' },
  { id: 2, title: 'Location', label: '3. Location' },
  { id: 3, title: 'Assign & Notes', label: '4. Assign' },
];

export default function AddManualLeadModal({
  salespersons,
  onClose,
  onCreated,
}: AddManualLeadModalProps) {
  const [step, setStep] = useState<number>(0);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<number>(0);

  const [companyName, setCompanyName] = useState('');
  const [category, setCategory] = useState('CORPORATE_OFFICE');
  const [city, setCity] = useState('Ahmedabad');
  const [officeSqFt, setOfficeSqFt] = useState('');
  const [leadTier, setLeadTier] = useState('AUTO');

  const [contactPerson, setContactPerson] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');

  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');

  const [assignedToId, setAssignedToId] = useState('');
  const [bossPriority, setBossPriority] = useState<'HIGH' | 'NORMAL' | 'LOW'>('NORMAL');
  const [isStarredByBoss, setIsStarredByBoss] = useState(false);
  const [bossNotes, setBossNotes] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 0 && companyName.trim().length < 2) {
      return 'Please enter the company name (at least 2 characters).';
    }
    if (targetStep === 1 && phone.replace(/\D/g, '').length < 7) {
      return 'Please enter a valid phone number (at least 7 digits).';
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

    const err0 = validateStep(0);
    if (err0) {
      setStep(0);
      setErrorMsg(err0);
      return;
    }
    const err1 = validateStep(1);
    if (err1) {
      setStep(1);
      setErrorMsg(err1);
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          category,
          segment: getSegmentForCategory(category),
          contactPerson: contactPerson.trim(),
          contactTitle: contactTitle.trim(),
          phone: phone.trim(),
          whatsappPhone: whatsappPhone.trim() || phone.trim(),
          email: email.trim(),
          website: website.trim(),
          city: city.trim() || 'Ahmedabad',
          address: address.trim(),
          officeSqFt: officeSqFt.trim() ? Number(officeSqFt.replace(/,/g, '')) : undefined,
          ...(leadTier !== 'AUTO' ? { leadTier } : {}),
          assignedToId: assignedToId || null,
          bossPriority,
          isStarredByBoss: isStarredByBoss || bossPriority === 'HIGH',
          bossNotes: bossNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not create lead.');
        return;
      }
      onCreated(data.lead);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while creating lead.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MilestoneWizardShell
      title="Add Lead Manually"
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
      submitLabel={isSubmitting ? 'Creating Lead...' : 'Create Lead'}
      isSubmitting={isSubmitting}
      errorMsg={errorMsg}
      maxWidthClass="max-w-[600px]"
      bodyMinHeightClass="min-h-[212px]"
    >
      {step === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Company / Account Name *
            </label>
            <input
              type="text"
              autoFocus
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="e.g., Pinnacle Corporate Tower Pvt Ltd"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-semibold text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Business Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-medium text-[#111111] bg-white focus:outline-none focus:border-[#000000]"
            >
              {Object.entries(LEAD_CATEGORIES).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              City / Business Zone
            </label>
            <input
              type="text"
              list="dfurn-manual-zones"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ahmedabad / SG Highway / GIFT City"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
            <datalist id="dfurn-manual-zones">
              <option value="Ahmedabad" />
              <option value="Gandhinagar" />
              {ZONES.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Office Area (Sq.Ft)
            </label>
            <input
              type="number"
              min={100}
              step={100}
              value={officeSqFt}
              onChange={(e) => setOfficeSqFt(e.target.value)}
              placeholder="e.g., 5000"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Initial Lead Tier
            </label>
            <select
              value={leadTier}
              onChange={(e) => setLeadTier(e.target.value)}
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-medium text-[#111111] bg-white focus:outline-none focus:border-[#000000]"
            >
              <option value="AUTO">Auto (Smart Score)</option>
              <option value="A+">Tier A+ (Enterprise)</option>
              <option value="A">Tier A (High Fit)</option>
              <option value="B">Tier B (Standard)</option>
              <option value="C">Tier C (Low Fit)</option>
            </select>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Contact Person
            </label>
            <input
              type="text"
              autoFocus
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="e.g., Rajesh Patel"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Designation / Role
            </label>
            <input
              type="text"
              value={contactTitle}
              onChange={(e) => setContactTitle(e.target.value)}
              placeholder="e.g., Admin Head / Architect / Director"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Phone Number *
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="+91 98250 12345"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              WhatsApp Number (optional)
            </label>
            <input
              type="tel"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="Same as phone if blank"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Work Email
            </label>
            <input
              type="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="procurement@company.com"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Website
            </label>
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://company.com"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Office / Site Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g., 402, Shapath V, SG Highway, Ahmedabad"
              className="w-full h-[40px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-3.5">
          <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] text-[12px] font-semibold text-[#333333] truncate">
            {companyName.trim()} · {city.trim() || 'Ahmedabad'} · {phone.trim()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Assign To Rep
              </label>
              <select
                value={assignedToId}
                onChange={(e) => setAssignedToId(e.target.value)}
                className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-medium text-[#111111] bg-white focus:outline-none focus:border-[#000000]"
              >
                <option value="">Unassigned (Open Queue)</option>
                {salespersons.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name} ({sp.designation || 'Sales'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
                Priority
              </label>
              <div className="flex items-center gap-1.5">
                {(['HIGH', 'NORMAL', 'LOW'] as const).map((lvl) => {
                  const active = bossPriority === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setBossPriority(lvl);
                        if (lvl === 'HIGH') setIsStarredByBoss(true);
                      }}
                      className={`flex-1 h-[38px] rounded-lg border text-[12px] font-bold cursor-pointer ${
                        active
                          ? 'bg-[#000000] text-white border-[#000000]'
                          : 'bg-white text-[#555555] border-[#DCD5C4] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {lvl === 'HIGH' ? 'High' : lvl === 'NORMAL' ? 'Normal' : 'Low'}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setIsStarredByBoss((prev) => !prev)}
                  title="Star as High Priority Lead"
                  className={`h-[38px] px-2.5 rounded-lg border cursor-pointer flex items-center justify-center ${
                    isStarredByBoss
                      ? 'bg-[#FFF5EB] border-[#FF7700] text-[#FF7700]'
                      : 'bg-white border-[#DCD5C4] text-[#999999]'
                  }`}
                >
                  <Star size={15} fill={isStarredByBoss ? '#FF7700' : 'none'} />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Manager Note / Scope Hint
            </label>
            <textarea
              rows={2}
              value={bossNotes}
              onChange={(e) => setBossNotes(e.target.value)}
              placeholder="Optional caller instructions (e.g., Looking for 60 linear workstations + 4 cabins)"
              className="w-full p-2.5 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
          </div>
        </div>
      )}
    </MilestoneWizardShell>
  );
}
