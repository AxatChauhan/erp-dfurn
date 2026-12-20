'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { D2C_MEDIA } from './d2cMediaManifest';
import { formatDimensionsMm } from './d2cMotionUtils';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

interface CustomFamily {
  id: string;
  label: string;
  summary: string;
  previewImage: string;
  dims: [number, number, number];
  swatches: Array<{ name: string; hex: string }>;
}

const CUSTOM_FAMILIES: CustomFamily[] = [
  {
    id: 'weaves',
    label: 'Outdoor Weaves & Rope',
    summary: 'Hand-braided star rope, open flat wicker, and tensioned round cords tuned to any terrace palette.',
    previewImage: D2C_MEDIA.custom.weaveDetail,
    dims: [2100, 880, 760],
    swatches: [
      { name: 'Warm Taupe', hex: '#a49582' },
      { name: 'Charcoal', hex: '#2e2d2b' },
      { name: 'Moss Green', hex: '#445243' },
      { name: 'Terracotta', hex: '#9e5c44' },
      { name: 'Sandstone', hex: '#c8b9a3' },
      { name: 'Ivory Rope', hex: '#e5ddd0' },
    ],
  },
  {
    id: 'fabrics',
    label: 'Boucle & Acrylic Fabrics',
    summary: 'Indoor stain-shield boucle and UV-fast outdoor acrylic weaves with removable tailored covers.',
    previewImage: D2C_MEDIA.custom.swatchesFlatlay,
    dims: [2400, 960, 740],
    swatches: [
      { name: 'Oat Linen', hex: '#e2dacb' },
      { name: 'Deep Olive', hex: '#4f5542' },
      { name: 'Crimson Clay', hex: '#6c2924' },
      { name: 'Slate Mist', hex: '#6f7478' },
      { name: 'Parchment', hex: '#d4cab8' },
      { name: 'Espresso', hex: '#3d3028' },
    ],
  },
  {
    id: 'frames',
    label: 'Timber & Powder Coats',
    summary: 'Seasoned teak, smoked walnut, pale ash, and architectural matte aluminum coats built to order.',
    previewImage: D2C_MEDIA.rigidity.aluminumWeld,
    dims: [1600, 780, 750],
    swatches: [
      { name: 'Natural Teak', hex: '#9c744c' },
      { name: 'Smoked Walnut', hex: '#4b382a' },
      { name: 'Pale Ash', hex: '#c8b89f' },
      { name: 'Graphite Coat', hex: '#252422' },
      { name: 'Desert Sand', hex: '#b8aa95' },
      { name: 'Sage Coat', hex: '#5b6355' },
    ],
  },
];

const BREADTH_STATS = [
  { value: 42, suffix: '+', label: 'Textile & rope weaves' },
  { value: 18, suffix: '', label: 'Matte powder coats' },
  { value: 12, suffix: '', label: 'Natural timber stains' },
  { value: 100, suffix: '%', label: 'Made to your plan' },
];

export function CustomizationFlexSection() {
  const { openCustomize } = useShowcase();
  const [familyIdx, setFamilyIdx] = useState(0);
  const [swatchIdx, setSwatchIdx] = useState(0);

  const family = CUSTOM_FAMILIES[familyIdx] ?? CUSTOM_FAMILIES[0];
  const swatch = family.swatches[swatchIdx] ?? family.swatches[0];
  const demoProductId =
    family.id === 'weaves' ? 'woven-chair' : family.id === 'fabrics' ? 'olive-sofa' : 'round-table';

  const handleFamily = (idx: number) => {
    setFamilyIdx(idx);
    setSwatchIdx(0);
  };

  return (
    <section
      id="sec-customization"
      data-testid="d2c-customization-section"
      aria-label="Custom finishes, weaves, and sizing"
      className="bg-[#f7f6f4] text-[#141311] px-5 sm:px-8 lg:px-12 py-20 sm:py-28 border-y border-[#e6e3dd]"
    >
      <div className="max-w-[1440px] mx-auto space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Endless variations across every piece
            </p>
            <CipherText
              text="Tailored in color, weave, timber, and size."
              as="h2"
              inView
              className="text-[clamp(1.85rem,3.4vw,3rem)] font-medium tracking-[-0.035em] leading-[1.06]"
            />
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-6">
            {BREADTH_STATS.map((stat) => (
              <div key={stat.label} className="space-y-1 border-t border-[#cfc7b8] pt-3">
                <p className="text-[28px] font-medium tracking-[-0.03em] leading-none">
                  <CountUpNumber value={stat.value} suffix={stat.suffix} durationMs={520} />
                </p>
                <p className="text-[12px] text-[#5a564f]">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Interactive swatch preview stage */}
          <div className="lg:col-span-7 relative aspect-[16/10] bg-[#141311] overflow-hidden">
            <Image
              src={family.previewImage}
              alt={`${family.label} in ${swatch.name}`}
              fill
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 transition-colors duration-500 mix-blend-multiply opacity-28"
              style={{ backgroundColor: swatch.hex }}
            />
            <div className="absolute left-5 bottom-5 flex items-center gap-3 px-4 py-2.5 rounded-full bg-white/95 backdrop-blur-md text-[#141311]">
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border border-black/15"
                style={{ backgroundColor: swatch.hex }}
              />
              <CipherText
                text={`${family.label} · ${swatch.name}`}
                triggerKey={`${family.id}-${swatch.name}`}
                className="text-[12px] font-medium"
                durationMs={240}
              />
            </div>
          </div>

          {/* Selector panel */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {CUSTOM_FAMILIES.map((f, idx) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFamily(idx)}
                    className={`h-9 px-4 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                      idx === familyIdx
                        ? 'bg-[#FF7700] text-white'
                        : 'border border-[#cfcac0] bg-white text-[#141311] hover:border-[#FF7700]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <p className="text-[15px] leading-relaxed text-[#5a564f]">{family.summary}</p>

              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                  Select finish swatch
                </p>
                <div className="grid grid-cols-6 gap-2.5">
                  {family.swatches.map((sw, idx) => {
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
                            ? 'ring-2 ring-offset-2 ring-[#141311] scale-[1.04] border-transparent'
                            : 'border-black/10 hover:scale-[1.03]'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-[#e6e3dd] flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <div className="space-y-0.5">
                <span className="text-[#726d64] block text-[12px]">Example bespoke envelope</span>
                <CipherText
                  text={formatDimensionsMm(family.dims[0], family.dims[1], family.dims[2])}
                  triggerKey={family.id}
                  className="font-medium tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={(e) => openCustomize(demoProductId, e.currentTarget)}
                className="h-9 px-4 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[11px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
              >
                Open customizer
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
