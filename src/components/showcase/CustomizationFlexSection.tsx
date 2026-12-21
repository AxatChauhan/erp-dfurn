'use client';

import React, { useState } from 'react';
import { Pause, Play } from 'lucide-react';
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

const MATERIAL_ITEMS = [
  'Braided Star Ropes',
  'Flat Wicker',
  'Spill-Shield Boucle',
  'Marine Acrylic',
  'Natural Teak',
  'Matte Powder Coats',
  'Bespoke Sizing',
];

function MarqueeSequence({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <div
      aria-hidden={ariaHidden}
      className="flex items-center shrink-0 text-[clamp(1.05rem,1.9vw,1.5rem)] text-[#4b4842] tracking-[-0.02em] whitespace-nowrap"
    >
      {MATERIAL_ITEMS.map((item) => (
        <span key={item} className="inline-flex items-center">
          <span>{item}</span>
          <span aria-hidden="true" className="text-[#FF7700] mx-4">
            &middot;
          </span>
        </span>
      ))}
    </div>
  );
}

/**
 * Minimalistic zero-photo customization showcase: calm whitespace, single bold headline,
 * continuously auto-looping edge-masked material marquee, and 3 quiet material metrics.
 */
export function CustomizationFlexSection() {
  const { openCustomize } = useShowcase();
  const [paused, setPaused] = useState(false);

  return (
    <section
      id="sec-customization"
      data-testid="d2c-customization-section"
      data-d2c-snap-section="true"
      aria-label="Custom weaves, ropes, fabrics, and tailored sizing"
      className="bg-[#f7f6f4] text-[#141311] px-6 sm:px-10 lg:px-16 py-12 lg:py-0 lg:h-[100svh] lg:min-h-[600px] lg:max-h-[880px] flex flex-col justify-center border-y border-[#e6e3dd] overflow-hidden"
    >
      <div className="max-w-[1160px] w-full mx-auto flex flex-col justify-between gap-9 sm:gap-10">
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

        {/* Continuously sliding auto-looping edge-masked material line */}
        <div className="relative flex items-center gap-3 border-y border-[#e6e3dd]/90">
          <div
            data-testid="d2c-kinetic-bands"
            className="flex-1 min-w-0 overflow-hidden py-5 select-none"
            style={{
              maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
              WebkitMaskImage:
                'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
            }}
          >
            <div
              data-paused={paused ? 'true' : 'false'}
              className="df-marquee-track"
            >
              <MarqueeSequence />
              <MarqueeSequence ariaHidden />
            </div>
          </div>

          <button
            type="button"
            data-testid="d2c-marquee-pause"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play material ticker' : 'Pause material ticker'}
            className="shrink-0 w-8 h-8 rounded-full border border-[#cfcac0] bg-[#f7f6f4] hover:border-[#FF7700] hover:text-[#FF7700] text-[#4b4842] flex items-center justify-center cursor-pointer transition-colors"
          >
            {paused ? (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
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
