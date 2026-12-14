'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Search, ShoppingBag } from 'lucide-react';
import { HERO_ENVIRONMENTS } from './showcaseData';

export interface HeroSectionProps {
  bagCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenConsult: () => void;
  onOpenBag: () => void;
}

/**
 * Composite Hero combining Oakywood's sunlit architectural mood & sticky trade tab,
 * Nest & Noir's floating glass pill nav + thumbnail switcher, and Zest Decor's CTA pill.
 */
export function HeroSection({
  bagCount,
  searchQuery,
  onSearchChange,
  onOpenConsult,
  onOpenBag,
}: HeroSectionProps) {
  const [activeEnvIndex, setActiveEnvIndex] = useState(0);
  const activeEnv = HERO_ENVIRONMENTS[activeEnvIndex] ?? HERO_ENVIRONMENTS[0];

  return (
    <section className="relative min-h-[580px] sm:min-h-[680px] flex flex-col justify-between overflow-hidden bg-[#1D1B18] text-white">
      <Image
        src={activeEnv.image}
        alt={activeEnv.alt}
        fill
        preload
        quality={80}
        sizes="100vw"
        className="object-cover object-center transition-opacity duration-500"
      />

      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-black/15 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/35 pointer-events-none" />

      <button
        type="button"
        onClick={onOpenConsult}
        className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-20 bg-black/85 hover:bg-[#FF7700] text-white text-xs font-medium px-2.5 py-4 rounded-l-lg tracking-wider transition cursor-pointer"
        style={{ writingMode: 'vertical-rl' }}
      >
        Book Free Design • 10% Trade
      </button>

      <header className="relative z-20 px-4 sm:px-8 pt-5 max-w-7xl w-full mx-auto">
        <div className="bg-white/92 backdrop-blur-md text-[#18181B] rounded-full px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 shadow-lg border border-white/60">
          <nav aria-label="Primary showcase navigation" className="hidden md:flex items-center gap-5 text-xs font-medium text-[#333333]">
            <a href="#sec-products" className="hover:text-[#FF7700] transition">Products</a>
            <a href="#sec-rigidity" className="hover:text-[#FF7700] transition">Engineering</a>
            <a href="#sec-shop-look" className="hover:text-[#FF7700] transition">Shop the Look</a>
            <a href="#sec-footer" className="hover:text-[#FF7700] transition">Studios</a>
          </nav>

          <a href="#sec-products" className="flex items-center shrink-0" aria-label="d'furn home">
            <Image
              src="/logo.png"
              alt="d'furn"
              width={92}
              height={26}
              quality={80}
              className="h-5 sm:h-6 w-auto object-contain"
            />
          </a>

          <div className="flex items-center gap-2.5">
            <label className="hidden sm:flex items-center gap-2 bg-[#F4F3ED] px-3 py-1.5 rounded-full text-xs text-[#666666] focus-within:ring-1 focus-within:ring-black/30">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search sofas, outdoor..."
                aria-label="Search showcase products"
                className="bg-transparent text-xs text-[#111111] placeholder:text-[#666666] outline-none w-36 lg:w-44"
              />
            </label>
            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Open quote bag (${bagCount} items)`}
              className="px-3.5 py-1.5 rounded-full bg-black text-white text-xs font-medium hover:bg-[#FF7700] transition cursor-pointer flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag</span>
              <span
                data-testid="hero-bag-count"
                className="px-1.5 py-0.5 rounded-full bg-white/20 text-[11px] leading-none tabular-nums"
              >
                {bagCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="relative z-20 px-5 sm:px-10 pb-8 sm:pb-12 pt-14 max-w-7xl w-full mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs tracking-widest uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700]" />
            <span>{activeEnv.eyebrow}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06]">
            {activeEnv.titleLine1}
            <br />
            {activeEnv.titleLine2}
          </h1>

          <p className="text-xs sm:text-sm text-white/85 max-w-md leading-relaxed">
            Modular living sofas, precision powder-coated outdoor lounges, and sculpted solid-wood tables crafted for homes, patios, and hospitality spaces.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#sec-products"
              className="px-5 py-2.5 rounded-full bg-white text-black hover:bg-[#FAF8F5] text-xs font-semibold transition"
            >
              Shop Collection
            </a>
            <button
              type="button"
              onClick={onOpenConsult}
              className="pl-4 pr-1.5 py-1.5 rounded-full bg-[#FF7700] hover:bg-[#e86c00] text-white text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer shadow-lg"
            >
              <span>Book a Free Design</span>
              <span className="w-7 h-7 rounded-full bg-white text-[#FF7700] flex items-center justify-center">
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-2">
          <span className="text-xs text-white/75 font-medium">Switch Hero Environment</span>
          <div className="flex items-center gap-2 bg-black/35 backdrop-blur-md p-1.5 rounded-xl border border-white/15">
            {HERO_ENVIRONMENTS.map((env, idx) => {
              const isSelected = idx === activeEnvIndex;
              return (
                <button
                  key={env.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveEnvIndex(idx)}
                  className={`relative w-20 h-12 rounded-lg overflow-hidden transition cursor-pointer ${
                    isSelected ? 'ring-2 ring-white opacity-100' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <Image
                    src={env.image}
                    alt={env.thumbLabel}
                    fill
                    quality={75}
                    sizes="80px"
                    className="object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-0.5 text-left text-[10px] font-medium text-white">
                    {env.thumbLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
