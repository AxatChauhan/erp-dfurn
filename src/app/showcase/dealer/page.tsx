'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';

export default function ShowcaseDealerPage() {
  const [form, setForm] = useState({
    name: '',
    firm: '',
    mobile: '',
    email: '',
    city: '',
    gstin: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/showcase/dealer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || 'Could not submit application.');
        return;
      }
      setSubmitted(true);
      toast.success('Trade & Dealer application received.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-28 pb-20 px-5 sm:px-8 lg:px-12">
        <div className="max-w-2xl mx-auto space-y-8">
          <div className="space-y-2 border-b border-[#e6e3dd] pb-6">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Trade, Architects &amp; Channel Partners
            </p>
            <h1 className="text-[clamp(2rem,4vw,3rem)] font-normal tracking-[-0.03em]">
              Partner with D&apos;furn Modular Systems
            </h1>
            <p className="text-sm text-[#5a564f]">
              Apply for trade pricing tiers, physical fabric swatch books, CAD 3D blocks, and hospitality project execution.
            </p>
          </div>

          {submitted ? (
            <div className="p-6 border border-[#27AE60] bg-[#FAF8F5] space-y-2">
              <p className="text-xs uppercase tracking-[0.1em] text-[#27AE60] font-semibold">
                Application Submitted
              </p>
              <p className="text-sm text-[#4b4842]">
                Our B2B Trade Desk will review your GSTIN/firm details and connect within 1 business day.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  autoComplete="name"
                  placeholder="Your Name *"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                />
                <input
                  autoComplete="organization"
                  placeholder="Architecture Studio / Firm"
                  value={form.firm}
                  onChange={(e) => setForm((p) => ({ ...p, firm: e.target.value }))}
                  className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                />
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="10-Digit Mobile *"
                  value={form.mobile}
                  onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))}
                  className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="Work Email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                />
                <input
                  required
                  autoComplete="address-level2"
                  placeholder="City *"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                />
                <input
                  placeholder="GSTIN (optional)"
                  value={form.gstin}
                  onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                  className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm font-mono focus:outline-none"
                />
              </div>
              <textarea
                rows={4}
                placeholder="Tell us about your studio, typical project volume, or showroom interest..."
                value={form.message}
                onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                className="w-full p-3 border border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto min-h-[44px] h-12 px-8 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer df-squash-press"
              >
                {submitting ? 'Submitting...' : 'Submit Partner Inquiry'}
              </button>
            </form>
          )}
        </div>
      </main>
      <D2cFooter />
    </div>
  );
}
