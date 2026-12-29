'use client';

import React, { useEffect, useRef } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { ComponentWarrantyCard } from './ComponentWarrantyCard';

export type TrustPolicyTopic = 'warranty' | 'timeline' | 'delivery' | 'trade';

const TOPIC_TABS: Array<{ id: TrustPolicyTopic; label: string }> = [
  { id: 'warranty', label: 'Warranty & Care' },
  { id: 'timeline', label: '15+ Day Build' },
  { id: 'delivery', label: 'Delivery & Room Fit' },
  { id: 'trade', label: 'Architect & Trade' },
];

/**
 * Clean Policy & Care Drawer/Modal opened from Footer Care & Guarantees links.
 */
export function TrustPolicyModal({
  openTopic,
  onSelectTopic,
  onClose,
}: {
  openTopic: TrustPolicyTopic | null;
  onSelectTopic: (topic: TrustPolicyTopic) => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!openTopic) return;
    const raf = window.requestAnimationFrame(() => closeRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [openTopic, onClose]);

  if (!openTopic) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="D'furn care and guarantees"
      data-testid="d2c-trust-policy-modal"
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="df-origin-panel df-origin-panel-enter bg-white text-[#141311] w-full max-w-3xl max-h-[92dvh] sm:max-h-[88svh] rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#e6e3dd] shadow-2xl">
        <div className="px-4 sm:px-6 py-4 bg-[#FAF8F5] border-b border-[#e6e3dd] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FF7700]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-[16px] font-semibold">D&apos;furn Craft &amp; Ownership Charter</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close ownership charter"
            className="min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full bg-white border border-[#c7c0b5] hover:border-[#141311] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 border-b border-[#e6e3dd] flex items-center gap-5 overflow-x-auto df-no-scrollbar df-mask-edges-x shrink-0">
          {TOPIC_TABS.map((t) => {
            const active = t.id === openTopic;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectTopic(t.id)}
                className={`pb-2.5 text-[12.5px] whitespace-nowrap border-b-2 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#141311] text-[#141311] font-semibold'
                    : 'border-transparent text-[#726d64] hover:text-[#141311]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain df-safe-bottom space-y-5 flex-1 min-h-0">
          {openTopic === 'warranty' ? (
            <div className="space-y-4">
              <p className="text-[14px] text-[#4b4842] leading-relaxed">
                Every D&apos;furn order carries explicit component-level coverage backed directly by our Ahmedabad and Pithampur factories.
              </p>
              <ComponentWarrantyCard isOutdoor={false} />
              <ComponentWarrantyCard isOutdoor />
            </div>
          ) : null}

          {openTopic === 'timeline' ? (
            <div className="space-y-4">
              <h3 className="text-[18px] font-medium">Built fresh to order in 15+ days</h3>
              <p className="text-[14px] text-[#4b4842] leading-relaxed">
                We do not warehouse flat-packed inventory. Your frame is cut, welded or joined, upholstered in your selected shade, and bench-checked across four stages:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { day: 'Days 1 to 4', title: 'Frame & Metal Work', desc: 'Solid wood joints or rust-proof outdoor aluminum frames built to your L × B × H mm size.' },
                  { day: 'Days 5 to 9', title: 'Finish & Seat Foam', desc: 'Smooth wood oil or weather-proof powder coat paired with supportive multi-layer foam.' },
                  { day: 'Days 10 to 13', title: 'Fabric & Stitching', desc: 'Double-stitched upholstery and custom cover fitting in your chosen color and weave.' },
                  { day: 'Days 14 to 15+', title: 'Final Check & Packing', desc: '14-point balance and finish check before protective corner packing for dispatch.' },
                ].map((stage) => (
                  <div key={stage.day} className="rounded-xl bg-[#FAF8F5] border border-[#e6e3dd] p-4 space-y-1">
                    <span className="text-[11px] font-semibold text-[#FF7700] uppercase tracking-[0.08em]">
                      {stage.day}
                    </span>
                    <p className="text-[14px] font-semibold">{stage.title}</p>
                    <p className="text-[12.5px] text-[#4b4842]">{stage.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {openTopic === 'delivery' ? (
            <div className="space-y-4">
              <h3 className="text-[18px] font-medium">Room delivery &amp; doorway check</h3>
              <p className="text-[14px] text-[#4b4842] leading-relaxed">
                No curb drop-offs. Every order travels in protective corner packing and is carried straight into your room by our team.
              </p>
              <ul className="space-y-2 text-[13.5px] text-[#4b4842] list-disc pl-5">
                <li>Doorway clearance guidance shown on every product page before ordering.</li>
                <li>Modular sections lock together cleanly with metal brackets inside your home.</li>
                <li>Send-your-own-fabric orders in Ahmedabad include free doorstep pickup.</li>
                <li>All packing material is cleared away by our crew after setup.</li>
              </ul>
            </div>
          ) : null}

          {openTopic === 'trade' ? (
            <div className="space-y-4">
              <h3 className="text-[18px] font-medium">Architects, designers &amp; bulk orders</h3>
              <p className="text-[14px] text-[#4b4842] leading-relaxed">
                Furnishing homes, resorts, clubhouses, or offices? Work directly with our factory team for custom sizes, B2B GST invoices, and custom fabric tailoring.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { title: '100% GST Tax Invoice', body: 'Complete HSN-coded B2B billing issued on your company GSTIN.' },
                  { title: 'Custom ±10 mm Sizing', body: 'Made to match your floor plan and doorway clearances.' },
                  { title: 'Commercial Grade', body: 'Heavy-duty upholstery fabrics and sun-safe outdoor cords.' },
                ].map((card) => (
                  <div key={card.title} className="rounded-xl bg-[#FAF8F5] border border-[#e6e3dd] p-4 space-y-1">
                    <p className="text-[13.5px] font-semibold">{card.title}</p>
                    <p className="text-[12px] text-[#4b4842]">{card.body}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
