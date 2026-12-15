'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Armchair,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { HERO_ENVIRONMENTS } from './showcaseData';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { useShowcase } from './ShowcaseContext';
import { StageCraftOverlay } from './StageCraftOverlay';

export interface HeroSectionProps {
  onOpenConsult?: () => void;
}

const HERO_AUTO_ROTATE_MS = 5000;

function getEnvironmentIcon(id: string) {
  switch (id) {
    case 'pavilion':
      return Landmark;
    case 'outdoor':
      return Sun;
    case 'living':
    default:
      return Armchair;
  }
}

/**
 * Composite Hero with auto-rotating environments (Pavilion, Outdoor, Living),
 * icon-driven manual controls, and StageCraftOverlay hairline pinpoints.
 */
export function HeroSection({ onOpenConsult }: HeroSectionProps) {
  const { handleOpenConsult, openCustomize, introState } = useShowcase();
  const triggerConsult = onOpenConsult ?? handleOpenConsult;
  const [activeEnvIndex, setActiveEnvIndex] = useState(0);
  const [isAutoPaused, setIsAutoPaused] = useState(false);
  const [isControlsHovered, setIsControlsHovered] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);

  const activeEnv = HERO_ENVIRONMENTS[activeEnvIndex] ?? HERO_ENVIRONMENTS[0];
  const envCount = HERO_ENVIRONMENTS.length;

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) {
      const rafId = window.requestAnimationFrame(() => setPrefersReduced(true));
      return () => window.cancelAnimationFrame(rafId);
    }
  }, []);

  const goToNext = useCallback(() => {
    setActiveEnvIndex((prev) => (prev + 1) % envCount);
  }, [envCount]);

  const goToPrev = useCallback(() => {
    setActiveEnvIndex((prev) => (prev - 1 + envCount) % envCount);
  }, [envCount]);

  useEffect(() => {
    if (introState !== 'done' || isAutoPaused || isControlsHovered || prefersReduced) {
      return;
    }
    const timer = window.setInterval(goToNext, HERO_AUTO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [introState, isAutoPaused, isControlsHovered, prefersReduced, goToNext]);

  return (
    <section
      id="sec-hero"
      className="relative min-h-[560px] sm:min-h-[min(660px,100svh)] sm:h-[100svh] sm:max-h-[760px] flex flex-col justify-between overflow-hidden bg-[#1D1B18] text-white"
    >
      <div className="absolute inset-0 max-w-[1760px] mx-auto">
        {HERO_ENVIRONMENTS.map((env, idx) => {
          const isCurrent = idx === activeEnvIndex;
          return (
            <Image
              key={env.id}
              src={env.image}
              alt={env.alt}
              fill
              preload={idx === 0}
              quality={80}
              sizes="(max-width: 1760px) 100vw, 1760px"
              className={`object-cover object-center transition-all duration-700 ease-out ${
                isCurrent ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03] pointer-events-none'
              }`}
            />
          );
        })}

        <div className="hidden 2xl:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#1D1B18] to-transparent pointer-events-none" />
        <div className="hidden 2xl:block absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#1D1B18] to-transparent pointer-events-none" />

        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-black/15 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/35 pointer-events-none" />

        {/* Unified hairline callout Info Pop-Up layer across Hero environments */}
        <StageCraftOverlay
          key={activeEnv.id}
          layout="cover"
          imageAspect={1344 / 756}
          title={activeEnv.thumbLabel}
          callouts={activeEnv.callouts}
          hudClassName="!left-auto right-5 sm:right-10 bottom-24 lg:bottom-28"
          onCalloutAction={(callout) => {
            if (callout.productId) {
              openCustomize(callout.productId);
            }
          }}
        />
      </div>

      <button
        type="button"
        onClick={triggerConsult}
        className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-20 bg-black/85 hover:bg-[#FF7700] text-white text-xs font-medium px-2.5 py-4 rounded-l-lg tracking-wider transition cursor-pointer"
        style={{ writingMode: 'vertical-rl' }}
      >
        Book Free Design · 10% Trade
      </button>

      <ShowcaseNavbar variant="overlay" />

      <div className="relative z-20 px-5 sm:px-10 pb-8 sm:pb-12 pt-14 max-w-7xl w-full mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6 pointer-events-none">
        <div className="max-w-xl space-y-4 pointer-events-auto">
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
            Modular living sofas, precision powder-coated outdoor lounges, and sculpted solid-wood
            tables crafted for homes, patios, and hospitality spaces.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/showcase/products"
              className="px-5 py-2.5 rounded-full bg-white text-black hover:bg-[#FAF8F5] text-xs font-semibold transition"
            >
              Shop Collection
            </Link>
            <button
              type="button"
              onClick={triggerConsult}
              className="pl-4 pr-1.5 py-1.5 rounded-full bg-[#FF7700] hover:bg-[#e86c00] text-white text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer shadow-lg"
            >
              <span>Book a Free Design</span>
              <span className="w-7 h-7 rounded-full bg-white text-[#FF7700] flex items-center justify-center">
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>

        <div
          className="flex flex-col items-start lg:items-end gap-2 pointer-events-auto"
          onMouseEnter={() => setIsControlsHovered(true)}
          onMouseLeave={() => setIsControlsHovered(false)}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/75 font-medium">Looks · {activeEnv.thumbLabel}</span>
            <div className="inline-flex items-center gap-1 bg-black/40 backdrop-blur-md p-1 rounded-full border border-white/15">
              <button
                type="button"
                onClick={goToPrev}
                aria-label="Previous hero look"
                className="w-6 h-6 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsAutoPaused((p) => !p)}
                aria-label={isAutoPaused ? 'Play hero rotation' : 'Pause hero rotation'}
                className="w-6 h-6 rounded-full hover:bg-[#FF7700] text-white flex items-center justify-center transition cursor-pointer"
              >
                {isAutoPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={goToNext}
                aria-label="Next hero look"
                className="w-6 h-6 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-black/35 backdrop-blur-md p-1.5 rounded-xl border border-white/15">
            {HERO_ENVIRONMENTS.map((env, idx) => {
              const isSelected = idx === activeEnvIndex;
              const EnvIcon = getEnvironmentIcon(env.id);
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
                  <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-black/55 backdrop-blur-xs flex items-center justify-center text-white">
                    <EnvIcon className="w-2.5 h-2.5" />
                  </span>
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 py-0.5 text-left text-[10px] font-medium text-white flex items-center justify-between">
                    <span>{env.thumbLabel}</span>
                    {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700]" />}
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
