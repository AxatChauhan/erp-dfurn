'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';

const TOPICS = [
  'Order status & factory progress',
  'Delivery slot or doorway access',
  'Warranty claim or cushion service',
  'Custom L x B x H sizing help',
  'Fabric swatch or Own-Fabric query',
];

export default function ShowcaseHelpPage() {
  const router = useRouter();
  const [trackOrderId, setTrackOrderId] = useState('');
  const [mobile, setMobile] = useState('');
  const [orderId, setOrderId] = useState('');
  const [topic, setTopic] = useState(TOPICS[0]);
  const [preferredContact, setPreferredContact] = useState<'wa' | 'call'>('wa');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/showcase/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, orderId, topic, preferredContact, message }),
      });
      const json = (await res.json().catch(() => ({}))) as { ticketCode?: string; error?: string };
      if (!res.ok) {
        toast.error(json.error || 'Could not log support ticket.');
        return;
      }
      setTicketCode(json.ticketCode || 'DFT-LOGGED');
      toast.success(`Support ticket ${json.ticketCode} created.`);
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
              Care &amp; Support
            </p>
            <h1 className="text-[clamp(2rem,4vw,3rem)] font-normal tracking-[-0.03em]">
              Need help with an order or finish?
            </h1>
            <p className="text-sm text-[#5a564f]">
              Our D&apos;furn Studio Care desk responds within 4 business hours via WhatsApp or phone.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleanId = trackOrderId.trim().toUpperCase();
              if (!cleanId) return;
              router.push(`/showcase/order/${encodeURIComponent(cleanId)}`);
            }}
            className="p-4 border border-[#e6e3dd] bg-[#FAF8F5] flex flex-col sm:flex-row gap-2.5 sm:items-end"
          >
            <div className="flex-1">
              <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64] block mb-1">
                Quick Order Track
              </label>
              <input
                value={trackOrderId}
                onChange={(e) => setTrackOrderId(e.target.value)}
                placeholder="Enter Order ID (e.g. DFW-100001)"
                className="w-full h-10 px-3 bg-white border border-[#d5d0c7] text-sm font-mono focus:outline-none focus:border-black"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer shrink-0"
            >
              Track Order →
            </button>
          </form>

          {ticketCode ? (
            <div className="p-6 border border-[#27AE60] bg-[#FAF8F5] space-y-2">
              <p className="text-xs uppercase tracking-[0.1em] text-[#27AE60] font-semibold">Ticket Logged</p>
              <p className="text-xl font-mono font-semibold">{ticketCode}</p>
              <p className="text-sm text-[#4b4842]">
                Our Ahmedabad care coordinator will reach out on +91 {mobile.replace(/\D/g, '').slice(-10)}.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">10-Digit Mobile</label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/[^\d+\-\s]/g, '').slice(0, 14))}
                    placeholder="98765 43210"
                    className="w-full min-h-[44px] h-11 border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Order ID (optional)</label>
                  <input
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value.toUpperCase())}
                    placeholder="DFW-100001"
                    className="w-full min-h-[44px] h-11 border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Topic</label>
                <div className="flex flex-wrap gap-2 pt-2">
                  {TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-full text-xs border cursor-pointer transition-colors ${
                        topic === t
                          ? 'bg-[#141311] text-white border-[#141311]'
                          : 'bg-white text-[#4b4842] border-[#cfc7b8]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Preferred Contact</label>
                <div className="flex gap-2.5 pt-2">
                  {(['wa', 'call'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPreferredContact(mode)}
                      className={`min-h-[44px] px-4 py-2 rounded-full text-xs border cursor-pointer ${
                        preferredContact === mode
                          ? 'bg-[#141311] text-white border-[#141311]'
                          : 'bg-white text-[#4b4842] border-[#cfc7b8]'
                      }`}
                    >
                      {mode === 'wa' ? 'WhatsApp' : 'Phone Call'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Details</label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share room floor, issue details, or customization notes..."
                  className="w-full p-3 mt-1 border border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto min-h-[44px] h-12 px-8 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer df-squash-press"
              >
                {submitting ? 'Submitting...' : 'Create Support Ticket'}
              </button>
            </form>
          )}
        </div>
      </main>
      <D2cFooter />
    </div>
  );
}
