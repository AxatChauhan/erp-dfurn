'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { D2C_MEDIA } from './d2cMediaManifest';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';

interface JourneyMilestone {
  pct: number;
  label: string;
  title: string;
  description: string;
  image: string;
}

const MILESTONES: JourneyMilestone[] = [
  {
    pct: 0,
    label: 'Ordered',
    title: 'You select your piece and finish.',
    description: 'Choose silhouette, weave, powder coat, and exact floorplan proportions online or with our studio.',
    image: D2C_MEDIA.journey[0],
  },
  {
    pct: 25,
    label: 'Received',
    title: 'Order logged directly into the workshop.',
    description: 'Our engineers verify dimensions, textile batches, and delivery access before cutting a single frame.',
    image: D2C_MEDIA.journey[1],
  },
  {
    pct: 50,
    label: 'Crafted',
    title: 'Welded, woven, and upholstered by hand.',
    description: 'Every tube is TIG-welded, braided in tension, cushioned, and tailored inside D\'furn\'s own facility.',
    image: D2C_MEDIA.journey[2],
  },
  {
    pct: 75,
    label: 'Dispatched',
    title: 'Multi-point check & protective crating.',
    description: 'Each completed piece clears structural and finish sign-off before scheduled dispatch across India.',
    image: D2C_MEDIA.journey[3],
  },
  {
    pct: 100,
    label: 'Delivered',
    title: 'Placed, unwrapped, and lived in.',
    description: 'White-glove setup in your home or terrace, ready for quiet mornings and years of gathering.',
    image: D2C_MEDIA.journey[4],
  },
];

/**
 * Sticky scroll-and-morph 0-100 process showcase: counts cleanly from 00 to 100
 * while morphing between the five order-to-delivery photography frames.
 */
export function ProcessJourneySection() {
  const trackRef = useRef<HTMLElement | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(Boolean(mq?.matches));
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const passed = Math.max(0, Math.min(scrollable, -rect.top));
      const p = passed / scrollable;
      const pct = Math.round(p * 100);
      setProgressPct(pct);
      const idx = Math.min(MILESTONES.length - 1, Math.floor(p * MILESTONES.length));
      setActiveIdx(idx);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const current = MILESTONES[activeIdx] ?? MILESTONES[0];

  return (
    <section
      ref={trackRef}
      id="sec-journey"
      data-testid="d2c-process-journey"
      aria-label="Order to delivery process from 0 to 100"
      className="relative bg-white text-[#141311]"
      style={{ height: '500svh' }}
    >
      {/* 5 snap stops (one per milestone 00, 25, 50, 75, 100) */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none flex flex-col">
        {MILESTONES.map((m) => (
          <div key={m.pct} data-d2c-snap-section="true" className="h-[100svh] w-full shrink-0" />
        ))}
      </div>

      <div className="sticky top-0 h-[100svh] flex items-center px-5 sm:px-8 lg:px-12 overflow-hidden">
        <div className="max-w-[1440px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left counter + step text */}
          <div className="lg:col-span-5 w-full min-w-0 space-y-6">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              From order to living space
            </p>

            <div className="flex items-baseline gap-2">
              <span
                data-testid="d2c-journey-counter"
                className="text-[clamp(4rem,8vw,6.75rem)] font-medium tracking-[-0.05em] leading-none"
              >
                <CountUpNumber value={progressPct} padStart={2} durationMs={180} />
              </span>
              <span className="text-[18px] text-[#7c766d] tabular-nums">/ 100</span>
            </div>

            {/* Progress bar */}
            <div className="space-y-3">
              <div className="h-[2px] w-full bg-[#e6e3dd] overflow-hidden">
                <div
                  className="h-full bg-[#FF7700] origin-left transition-transform duration-150"
                  style={{ transform: `scaleX(${(progressPct / 100).toFixed(3)})` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.08em]">
                {MILESTONES.map((m, i) => (
                  <span
                    key={m.label}
                    className={
                      i === activeIdx
                        ? 'text-[#FF7700] font-semibold'
                        : i < activeIdx
                          ? 'text-[#141311]'
                          : 'text-[#726d64]'
                    }
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 min-h-[112px]">
              <CipherText
                text={current.title}
                triggerKey={current.pct}
                as="h2"
                durationMs={280}
                className="text-[clamp(1.45rem,2.4vw,2.1rem)] font-medium tracking-[-0.03em] leading-tight"
              />
              <p className="text-[15px] leading-relaxed text-[#5a564f] max-w-md">
                {current.description}
              </p>
            </div>
          </div>

          {/* Right morphing image stack */}
          <div className="lg:col-span-7 w-full min-w-0 relative h-[300px] sm:h-[380px] lg:h-[clamp(360px,56vh,520px)] bg-[#f7f6f4] overflow-hidden">
            {MILESTONES.map((m, idx) => {
              const active = idx === activeIdx;
              return (
                <div
                  key={m.pct}
                  aria-hidden={!active}
                  className="absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    opacity: active ? 1 : 0,
                    clipPath: reducedMotion ? 'none' : active ? 'inset(0 0% 0 0)' : 'inset(0 8% 0 0)',
                    transform: reducedMotion ? 'none' : active ? 'scale(1)' : 'scale(1.05)',
                  }}
                >
                  <Image
                    src={m.image}
                    alt={`${m.pct}% · ${m.label}`}
                    fill
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="object-cover"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
