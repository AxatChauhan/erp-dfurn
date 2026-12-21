'use client';

import React, { useEffect, useRef, useState } from 'react';
import { computeKineticBandOffset } from './d2cMotionUtils';
import { computeTotalCombinationCount } from './d2cCustomizationOptions';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

const TOTAL_COMBOS = computeTotalCombinationCount();

const QUIET_METRICS = [
  { value: 42, suffix: '+', label: 'Weaves & fabrics' },
  { value: 55000, suffix: '+', label: 'Martindale rub test' },
  { value: 10, prefix: '±', suffix: ' mm', label: 'Tailored sizing' },
];

/**
 * Minimalistic zero-photo customization showcase: calm whitespace, single bold headline,
 * soft edge-masked scroll glide line, and 3 quiet material metrics.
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

  const glide = reducedMotion ? 0 : computeKineticBandOffset(scrollProgress, 72);

  return (
    <section
      ref={secRef}
      id="sec-customization"
      data-testid="d2c-customization-section"
      data-d2c-snap-section="true"
      aria-label="Custom weaves, ropes, fabrics, and tailored sizing"
      className="bg-[#f7f6f4] text-[#141311] px-6 sm:px-10 lg:px-16 py-16 lg:py-0 lg:h-[100svh] lg:min-h-[600px] lg:max-h-[880px] flex flex-col justify-center border-y border-[#e6e3dd] overflow-hidden"
    >
      <div className="max-w-[1160px] w-full mx-auto flex flex-col justify-between gap-12 sm:gap-14">
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#FF7700] font-semibold">
            Built to order
          </p>
          <h2 className="text-[clamp(2.35rem,5.2vw,4.6rem)] font-medium tracking-[-0.04em] leading-[1.03]">
            Over{' '}
            <span className="text-[#FF7700]">
              <CountUpNumber value={TOTAL_COMBOS} suffix="+" durationMs={520} />
            </span>{' '}
            ways
            <br />
            <CipherText text="to make it yours." inView durationMs={360} />
          </h2>
        </div>

        {/* Single soft edge-masked scroll-drifting line */}
        <div
          data-testid="d2c-kinetic-bands"
          className="overflow-hidden py-5 border-y border-[#e6e3dd]/90 select-none"
          style={{
            maskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
            WebkitMaskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
          }}
        >
          <p
            className="text-[clamp(1.05rem,1.9vw,1.5rem)] text-[#4b4842] tracking-[-0.02em] whitespace-nowrap text-center will-change-transform"
            style={{ transform: `translate3d(${glide}px, 0, 0)` }}
          >
            Braided Star Ropes <span className="text-[#FF7700] mx-2">·</span> Flat Wicker{' '}
            <span className="text-[#FF7700] mx-2">·</span> Spill-Shield Boucle{' '}
            <span className="text-[#FF7700] mx-2">·</span> Marine Acrylic{' '}
            <span className="text-[#FF7700] mx-2">·</span> Natural Teak{' '}
            <span className="text-[#FF7700] mx-2">·</span> Matte Powder Coats{' '}
            <span className="text-[#FF7700] mx-2">·</span> Bespoke Sizing
          </p>
        </div>

        {/* 3 quiet metrics + understated trigger */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-8">
          <div className="grid grid-cols-3 gap-6 sm:gap-12">
            {QUIET_METRICS.map((m) => (
              <div key={m.label} className="space-y-1">
                <p className="text-[clamp(1.5rem,2.4vw,2.2rem)] font-medium tracking-[-0.03em] leading-none tabular-nums">
                  {m.prefix ?? ''}
                  <CountUpNumber value={m.value} suffix={m.suffix} durationMs={480} />
                </p>
                <p className="text-[12px] text-[#726d64]">{m.label}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            data-testid="d2c-customization-open"
            onClick={(e) => openCustomize('olive-sofa', e.currentTarget)}
            className="self-start sm:self-end text-[13px] font-medium text-[#141311] border-b border-[#141311] hover:text-[#FF7700] hover:border-[#FF7700] pb-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            Open customizer &rarr;
          </button>
        </div>
      </div>
    </section>
  );
}
