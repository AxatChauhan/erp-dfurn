'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { formatDimensionsMm } from './d2cMotionUtils';
import {
  BESPOKE_SIZE_PRESETS,
  CUSTOMIZATION_DIMENSIONS,
  computeTotalCombinationCount,
} from './d2cCustomizationOptions';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

const TOTAL_COMBOS = computeTotalCombinationCount();

const BREADTH_STATS = [
  { value: 14, suffix: '+', label: 'Weaves & braided ropes' },
  { value: 28, suffix: '+', label: 'Performance fabrics' },
  { value: 30, suffix: '', label: 'Powder coats & timbers' },
  { value: TOTAL_COMBOS, suffix: '+', label: 'Built-to-plan combos' },
];

export function CustomizationFlexSection() {
  const { openCustomize } = useShowcase();
  const [dimIdx, setDimIdx] = useState(0);
  const [subIdx, setSubIdx] = useState(0);
  const [swatchIdx, setSwatchIdx] = useState(0);
  const [sizeIdx, setSizeIdx] = useState(2);

  const dim = CUSTOMIZATION_DIMENSIONS[dimIdx] ?? CUSTOMIZATION_DIMENSIONS[0];
  const subOption = dim.subOptions[subIdx] ?? dim.subOptions[0];
  const swatch = dim.swatches[swatchIdx] ?? dim.swatches[0];
  const sizePreset = BESPOKE_SIZE_PRESETS[sizeIdx] ?? BESPOKE_SIZE_PRESETS[0];

  const handleDimension = (idx: number) => {
    setDimIdx(idx);
    setSubIdx(0);
    setSwatchIdx(0);
  };

  return (
    <section
      id="sec-customization"
      data-testid="d2c-customization-section"
      data-d2c-snap-section="true"
      aria-label="Custom finishes, weaves, ropes, fabrics, and sizing"
      className="bg-[#f7f6f4] text-[#141311] px-5 sm:px-8 lg:px-12 py-10 lg:py-0 lg:h-[100svh] lg:min-h-[620px] lg:max-h-[900px] flex flex-col justify-center border-y border-[#e6e3dd] overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto space-y-5 lg:space-y-6">
        {/* Top headline + quantifiable customization volume */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className="lg:col-span-6 w-full min-w-0 space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Every detail built to specification
            </p>
            <CipherText
              text="Hundreds of custom finishes. Engineered to outlast."
              as="h2"
              inView
              className="text-[clamp(1.5rem,2.6vw,2.35rem)] font-medium tracking-[-0.035em] leading-[1.08]"
            />
          </div>

          <div className="lg:col-span-6 w-full min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {BREADTH_STATS.map((stat) => (
              <div key={stat.label} className="space-y-0.5 border-t border-[#cfcac0] pt-2">
                <p className="text-[20px] sm:text-[22px] font-medium tracking-[-0.03em] leading-none">
                  <CountUpNumber value={stat.value} suffix={stat.suffix} durationMs={520} />
                </p>
                <p className="text-[11px] text-[#4b4842] leading-snug">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Stage: Tactile Material & Engineering Proof Preview */}
          <div className="lg:col-span-7 w-full min-w-0 relative h-[280px] sm:h-[340px] lg:h-[clamp(320px,50vh,450px)] bg-[#141311] rounded-xl overflow-hidden">
            <Image
              src={dim.previewImage}
              alt={`${dim.tabLabel} in ${swatch.name}`}
              fill
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 transition-colors duration-500 mix-blend-multiply opacity-25"
              style={{ backgroundColor: swatch.hex }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/15 to-black/30"
            />

            {/* Top-left Material Lab Rating pill */}
            <div className="absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-2">
              <div className="px-3.5 py-2 rounded-xl bg-white/88 backdrop-blur-md border border-[#141311]/12 text-[#141311] shadow-sm max-w-xs">
                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#FF7700]">
                  {dim.variantLabel}
                </p>
                <p className="text-[13px] font-semibold leading-tight mt-0.5">{dim.gradeHeadline}</p>
                <p className="text-[11px] text-[#4b4842] leading-snug mt-0.5">{dim.gradeSubtext}</p>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md text-[#141311] shadow-sm">
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: swatch.hex }}
                />
                <CipherText
                  text={`${subOption} · ${swatch.name}`}
                  triggerKey={`${dim.id}-${subOption}-${swatch.name}`}
                  className="text-[11.5px] font-medium whitespace-nowrap"
                  durationMs={220}
                />
              </div>
            </div>

            {/* Bottom 3-column Textile & Metallurgy Performance Proof Strip */}
            <div
              data-testid="d2c-customization-proofs"
              className="absolute inset-x-4 bottom-4 grid grid-cols-3 gap-2.5"
            >
              {dim.proofBadges.map((badge) => (
                <div
                  key={badge.label}
                  className="px-3 py-2.5 rounded-xl bg-white/86 backdrop-blur-md border border-white/50 text-[#141311] shadow-sm"
                >
                  <p className="text-[13px] sm:text-[14px] font-semibold tracking-[-0.02em] leading-none text-[#141311]">
                    {badge.metric}
                  </p>
                  <p className="text-[10.5px] text-[#4b4842] leading-tight mt-1">{badge.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Configurator: 5 Custom Dimensions + Sub-Patterns + Swatches */}
          <div className="lg:col-span-5 w-full min-w-0 flex flex-col justify-between gap-4 lg:h-[clamp(320px,50vh,450px)]">
            <div className="space-y-4">
              {/* 5 Customization Dimension Tabs */}
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Customization categories">
                {CUSTOMIZATION_DIMENSIONS.map((d, idx) => {
                  const active = idx === dimIdx;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="tab"
                      data-testid={`d2c-custom-tab-${d.id}`}
                      aria-selected={active}
                      onClick={() => handleDimension(idx)}
                      className={`h-8 px-3 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#FF7700] text-white'
                          : 'border border-[#cfcac0] bg-white text-[#141311] hover:border-[#FF7700]'
                      }`}
                    >
                      {d.tabLabel}
                    </button>
                  );
                })}
              </div>

              <p className="text-[13.5px] leading-relaxed text-[#4b4842]">{dim.summary}</p>

              {/* Sub-type / Construction / Size Preset selector */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#726d64] block">
                  {dim.id === 'sizing' ? 'Select room proportion' : 'Choose weave, profile, or build'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {dim.id === 'sizing'
                    ? BESPOKE_SIZE_PRESETS.map((preset, idx) => {
                        const selected = idx === sizeIdx;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setSizeIdx(idx);
                              setSubIdx(idx);
                            }}
                            className={`px-3 py-1.5 rounded-lg border text-[11.5px] font-medium cursor-pointer transition-colors ${
                              selected
                                ? 'border-[#141311] bg-[#141311] text-white'
                                : 'border-[#cfcac0] bg-white text-[#141311] hover:border-[#FF7700]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })
                    : dim.subOptions.map((opt, idx) => {
                        const selected = idx === subIdx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setSubIdx(idx)}
                            className={`px-3 py-1.5 rounded-lg border text-[11.5px] font-medium cursor-pointer transition-colors ${
                              selected
                                ? 'border-[#141311] bg-[#141311] text-white'
                                : 'border-[#cfcac0] bg-white text-[#141311] hover:border-[#FF7700]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                </div>
              </div>

              {/* 6-8 Finish Swatches */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.12em] text-[#726d64]">
                  <span>Colorway palette ({dim.swatches.length} shown)</span>
                  <span className="text-[#141311] font-medium">{swatch.name}</span>
                </div>
                <div className="grid grid-cols-8 gap-2">
                  {dim.swatches.map((sw, idx) => {
                    const selected = idx === swatchIdx;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={sw.name}
                        aria-pressed={selected}
                        onClick={() => setSwatchIdx(idx)}
                        className={`relative aspect-square rounded-sm border transition-transform cursor-pointer ${
                          selected
                            ? 'ring-2 ring-offset-2 ring-[#FF7700] scale-[1.06] border-transparent'
                            : 'border-black/15 hover:scale-[1.04]'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-[#e6e3dd] flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <div className="space-y-0.5">
                <span className="text-[#726d64] block text-[11px]">
                  {dim.id === 'sizing' ? sizePreset.note : 'Example bespoke envelope'}
                </span>
                <CipherText
                  text={formatDimensionsMm(sizePreset.dims[0], sizePreset.dims[1], sizePreset.dims[2])}
                  triggerKey={`${dim.id}-${sizePreset.id}`}
                  className="font-medium tabular-nums text-[12.5px]"
                />
              </div>
              <button
                type="button"
                data-testid="d2c-customization-open"
                onClick={(e) => openCustomize(dim.demoProductId, e.currentTarget)}
                className="h-9 px-4 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[11px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
              >
                Open studio customizer
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
