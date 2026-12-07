'use client';

import React, { useState } from 'react';
import { Building2, Plus, Star, X } from 'lucide-react';
import { LEAD_CATEGORIES, ZONES, getSegmentForCategory } from '@/lib/lead-engine/config';
import { LeadItem, SalespersonOption } from './leadHelpers';

interface AddManualLeadModalProps {
  salespersons: SalespersonOption[];
  onClose: () => void;
  onCreated: (lead: LeadItem) => void;
}

export default function AddManualLeadModal({
  salespersons,
  onClose,
  onCreated,
}: AddManualLeadModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [category, setCategory] = useState('CORPORATE_OFFICE');
  const [contactPerson, setContactPerson] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [city, setCity] = useState('Ahmedabad');
  const [address, setAddress] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [bossPriority, setBossPriority] = useState<'HIGH' | 'NORMAL' | 'LOW'>('NORMAL');
  const [isStarredByBoss, setIsStarredByBoss] = useState(false);
  const [bossNotes, setBossNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (companyName.trim().length < 2) {
      setErrorMsg('Please enter the company name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }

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
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(0,0,0,0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          background: '#FFFFFF',
          borderRadius: 16,
          maxWidth: 620,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          border: '1px solid #E5DFD3',
          boxShadow: '0 22px 60px rgba(0,0,0,0.32)',
          padding: 22,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FFF5EB] border border-[#FFD7B0] flex items-center justify-center text-[#FF7700]">
              <Building2 size={16} />
            </div>
            <div>
              <h3 className="text-[16px] font-extrabold text-[#000000]">
                Add Lead Manually
              </h3>
              <p className="text-[11.5px] text-[#8B8778]">
                Create a B2B commercial prospect directly into the Dial Queue
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual lead form"
            className="text-[#8B8778] hover:text-[#000000] cursor-pointer p-1"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12px] font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Company / Account Name *
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g., Pinnacle Corporate Tower Pvt Ltd"
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-semibold text-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Business Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-medium text-[#111111] bg-white"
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
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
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
              Contact Person
            </label>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="e.g., Rajesh Patel"
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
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
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Phone Number *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98250 12345"
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111]"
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
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-mono text-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Work Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="procurement@company.com"
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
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
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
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
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Assign To Rep
            </label>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="w-full h-[38px] px-3 rounded-lg border border-[#DCD5C4] text-[13px] font-medium text-[#111111] bg-white"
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
            <div className="flex items-center gap-2">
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
                        : 'bg-white text-[#555555] border-[#DCD5C4]'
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

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#666258] mb-1">
              Manager Note / Scope Hint
            </label>
            <textarea
              rows={2}
              value={bossNotes}
              onChange={(e) => setBossNotes(e.target.value)}
              placeholder="Optional caller instructions (e.g., Looking for 60 linear workstations + 4 cabins)"
              className="w-full p-2.5 rounded-lg border border-[#DCD5C4] text-[13px] text-[#111111]"
            />
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-[#F0ECE4] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] px-4 rounded-lg bg-white border border-[#DCD5C4] text-[12.5px] font-bold text-[#444444] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 h-[38px] px-5 rounded-lg bg-[#000000] text-white border border-[#000000] text-[12.5px] font-bold cursor-pointer disabled:opacity-50"
          >
            <Plus size={14} />
            <span>{isSubmitting ? 'Creating Lead...' : 'Create Lead'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
