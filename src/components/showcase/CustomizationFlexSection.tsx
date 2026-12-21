'use client';

import React, { useEffect, useRef, useState } from 'react';
import { computeKineticBandOffset } from './d2cMotionUtils';
import { computeTotalCombinationCount } from './d2cCustomizationOptions';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

const TOTAL_COMBOS = computeTotalCombinationCount();

const PROOF_METRICS = [
  { value: TOTAL_COMBOS, suffix: '+', label: 'Finish combinations', sub: 'Ropes · Weaves · Coats · Timbers' },
  { value: 55000, suffix: '+', label: 'Martindale rub test', sub: 'Spill-shield boucle & outdoor acrylic' },
  { value: 2000, suffix: 'h', label: 'UV weather fade lock', sub: 'Marine polyolefin & TIG alloy' },
  { value: 10, suffix: 'mm', label: 'Bespoke floorplan step', sub: 'Tailored depth, arm & span' },
];

/**
 * Zero-photo, oversized scroll-animated typography showcase flexing D'furn's
 * customization breadth (ropes, weaves, fabrics, powder coats, and custom sizing).
 */
export function CustomizationFlexSection() {
  const { openCustomize } = useShowcase();
  const secRef = useRef<HTMLElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0.5);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const syncRm = () => setReducedMotion(Boolean(mq?.matches));
    syncRm();
    mq?.addEventListener?.('change', syncRm);

    let raf = 0;
    const update = () => {
      raf = 0;
      const el = secRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = window.innerHeight + rect.height;
      const raw = total > 0 ? (window.innerHeight - rect.top) / total : 0.5;
      setScrollProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      mq?.removeEventListener?.('change', syncRm);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const driftOne = reducedMotion ? 0 : computeKineticBandOffset(scrollProgress, 120);
  const driftTwo = reducedMotion ? 0 : -computeKineticBandOffset(scrollProgress, 145);
  const driftThree = reducedMotion ? 0 : computeKineticBandOffset(scrollProgress, 95);

  return (
    <section
      ref={secRef}
      id="sec-customization"
      data-testid="d2c-customization-section"
      data-d2c-snap-section="true"
      aria-label="Endless finish, weave, rope, and sizing customization"
      className="bg-[#f7f6f4] text-[#141311] px-5 sm:px-8 lg:px-12 py-10 lg:py-0 lg:h-[100svh] lg:min-h-[600px] lg:max-h-[880px] flex flex-col justify-center border-y border-[#e6e3dd] overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto flex flex-col justify-between gap-7 lg:gap-8">
        {/* Bold Top Statement */}
        <div className="space-y-3">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#FF7700] font-semibold">
            Endless customization · Zero compromise
          </p>
          <h2 className="text-[clamp(2.25rem,5.2vw,4.75rem)] font-medium tracking-[-0.045em] leading-[0.96]">
            Every weave. Every rope.{' '}
            <span className="block sm:inline">Every shade.</span>{' '}
            <span className="text-[#FF7700]">
              <CipherText text="Built your way." inView durationMs={380} />
            </span>
          </h2>
        </div>

        {/* Scroll-Driven Kinetic Spec Ribbons (Zero Photos) */}
        <div
          data-testid="d2c-kinetic-bands"
          className="-mx-5 sm:-mx-8 lg:-mx-12 py-4 sm:py-5 border-y border-[#e6e3dd] space-y-2.5 sm:space-y-3 overflow-hidden select-none"
        >
          <div
            className="flex items-center justify-center whitespace-nowrap will-change-transform"
            style={{ transform: `translate3d(${driftOne}px, 0, 0)` }}
          >
            <p className="text-[clamp(1.35rem,3vw,2.65rem)] font-medium tracking-[-0.035em] leading-none text-[#141311]">
              14+ BRAIDED ROPES &amp; WEAVES <span className="text-[#FF7700]">·</span> 28+ PERFORMANCE FABRICS{' '}
              <span className="text-[#FF7700]">·</span> 30 POWDER COATS &amp; TIMBERS
            </p>
          </div>

          <div
            className="flex items-center justify-center whitespace-nowrap will-change-transform"
            style={{ transform: `translate3d(${driftTwo}px, 0, 0)` }}
          >
            <p className="text-[clamp(1.35rem,3vw,2.65rem)] font-medium tracking-[-0.035em] leading-none text-[#4b4842]">
              55,000+ MARTINDALE BOUCLE <span className="text-[#FF7700]">·</span> UV 2,000+ HR ACRYLIC{' '}
              <span className="text-[#FF7700]">·</span> PFA-FREE SPILL SHIELD{' '}
              <span className="text-[#FF7700]">·</span> 360° TIG MARINE ALUMINUM
            </p>
          </div>

          <div
            className="flex items-center justify-center whitespace-nowrap will-change-transform"
            style={{ transform: `translate3d(${driftThree}px, 0, 0)` }}
          >
            <p className="text-[clamp(1.35rem,3vw,2.65rem)] font-medium tracking-[-0.035em] leading-none text-[#141311]">
              1,260+ STUDIO COMBINATIONS <span className="text-[#FF7700]">·</span> ±10 MM CUSTOM SIZING{' '}
              <span className="text-[#FF7700]">·</span> QUICK-DRY MONSOON CORE
            </p>
          </div>
        </div>

        {/* Bottom Big Numbers + Studio Customizer Trigger */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-6 items-end">
          <div className="col-span-2 lg:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-5">
            {PROOF_METRICS.map((m) => (
              <div key={m.label} className="border-t border-[#cfcac0] pt-3 space-y-1">
                <p className="text-[clamp(1.65rem,2.6vw,2.45rem)] font-medium tracking-[-0.035em] leading-none tabular-nums">
                  {m.label === 'Bespoke floorplan step' ? '±' : ''}
                  {m.label === 'UV weather fade lock' ? 'UV ' : ''}
                  <CountUpNumber value={m.value} suffix={m.suffix} durationMs={520} />
                </p>
                <p className="text-[12.5px] font-medium text-[#141311]">{m.label}</p>
                <p className="text-[11px] text-[#726d64]">{m.sub}</p>
              </div>
            ))}
          </div>

          <div className="col-span-2 lg:col-span-3 flex lg:justify-end">
            <button
              type="button"
              data-testid="d2c-customization-open"
              onClick={(e) => openCustomize('olive-sofa', e.currentTarget)}
              className="h-11 px-6 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[11.5px] font-semibold uppercase tracking-[0.1em] cursor-pointer transition-colors whitespace-nowrap"
            >
              Open studio customizer
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
