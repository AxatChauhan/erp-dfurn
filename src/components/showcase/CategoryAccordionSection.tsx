'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Pause, Play, Plus } from 'lucide-react';
import { D2C_PRIMARY_CATEGORIES } from './showcaseCategories';
import { CipherText } from './CipherText';
import { useShowcase } from './ShowcaseContext';

/**
 * Auto-expanding 5-panel horizontal category showcase inspired by the
 * accordion explore pattern, adapted cleanly to #ffffff editorial framing.
 */
export function CategoryAccordionSection() {
  const { navigateWithOrigin } = useShowcase();
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);

  const count = D2C_PRIMARY_CATEGORIES.length;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (autoPaused || hoverPaused || prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoPaused, hoverPaused, count]);

  return (
    <section
      id="sec-categories"
      data-testid="d2c-category-accordion"
      data-d2c-snap-section="true"
      aria-label="Explore furniture categories by room"
      className="bg-white text-[#141311] px-5 sm:px-8 lg:px-12 py-12 lg:py-0 lg:h-[100svh] lg:min-h-[640px] lg:max-h-[920px] flex flex-col justify-center overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Explore by room
            </p>
            <CipherText
              text="Five spaces, one craft language."
              as="h2"
              inView
              className="text-[clamp(1.65rem,2.9vw,2.65rem)] font-medium tracking-[-0.035em] leading-[1.05]"
            />
          </div>

          <button
            type="button"
            data-testid="d2c-accordion-pause"
            onClick={() => setAutoPaused((p) => !p)}
            aria-label={autoPaused ? 'Play category rotation' : 'Pause category rotation'}
            className="h-9 px-4 rounded-full border border-[#cfcac0] hover:border-[#FF7700] hover:text-[#FF7700] text-[11px] font-medium uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {autoPaused ? (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            )}
          </button>
        </div>

        {/* Desktop horizontal auto-expanding strips */}
        <div
          onPointerEnter={() => setHoverPaused(true)}
          onPointerLeave={() => setHoverPaused(false)}
          onFocus={() => setHoverPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setHoverPaused(false);
            }
          }}
          className="hidden lg:flex gap-3 h-[clamp(360px,58vh,500px)]"
        >
          {D2C_PRIMARY_CATEGORIES.map((cat, idx) => {
            const expanded = idx === activeIndex;
            return (
              <div
                key={cat.slug}
                onMouseEnter={() => setActiveIndex(idx)}
                style={{ flex: expanded ? 4.4 : 0.72 }}
                className="relative overflow-hidden bg-[#141311] text-[#ffffff] transition-[flex] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] min-w-0"
              >
                <Image
                  src={cat.stripImage}
                  alt={cat.title}
                  fill
                  sizes={expanded ? '55vw' : '12vw'}
                  className={`object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    expanded ? 'scale-100 opacity-90' : 'scale-105 opacity-62'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 transition-opacity duration-500 ${
                    expanded
                      ? 'bg-gradient-to-t from-black/72 via-black/22 to-transparent'
                      : 'bg-black/42'
                  }`}
                />

                {/* Top index */}
                <span className="absolute top-5 left-5 z-10 text-[12px] tracking-[0.12em] text-[#ffffff]/80 tabular-nums">
                  {cat.index}
                </span>

                {expanded ? (
                  <div className="absolute inset-x-0 bottom-0 z-10 p-8 space-y-3 max-w-md">
                    <CipherText
                      text={cat.title}
                      triggerKey={cat.slug}
                      as="h3"
                      durationMs={280}
                      className="text-[36px] font-medium tracking-[-0.035em] leading-none"
                    />
                    <p className="text-[14px] leading-relaxed text-[#ffffff]/85">
                      {cat.description}
                    </p>
                    <Link
                      href={`/showcase/categories/${cat.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateWithOrigin(`/showcase/categories/${cat.slug}`, e.currentTarget);
                      }}
                      className="inline-flex items-center gap-2 pt-2 text-[12px] font-medium uppercase tracking-[0.12em] border-b border-[#FF7700] text-white pb-1 hover:text-[#FF7700] transition-colors"
                    >
                      <span>Explore {cat.title}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Expand ${cat.title}`}
                    className="absolute inset-0 z-10 flex flex-col items-center justify-end pb-7 gap-3 cursor-pointer"
                  >
                    <span className="df-vertical-label text-[16px] font-medium tracking-[0.06em] uppercase text-[#ffffff]">
                      {cat.shortLabel}
                    </span>
                    <Plus className="w-4 h-4 text-[#ffffff]/85" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Tablet & Mobile clean stack */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden">
          {D2C_PRIMARY_CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/showcase/categories/${cat.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigateWithOrigin(`/showcase/categories/${cat.slug}`, e.currentTarget);
              }}
              className="group relative aspect-[4/3] overflow-hidden bg-[#141311] text-[#ffffff]"
            >
              <Image
                src={cat.stripImage}
                alt={cat.title}
                fill
                sizes="(min-width: 640px) 50vw, 100vw"
                className="object-cover opacity-85 transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-2">
                <div>
                  <span className="text-[11px] tracking-[0.12em] text-[#ffffff]/75">{cat.index}</span>
                  <h3 className="text-[24px] font-medium tracking-[-0.03em] leading-tight">
                    {cat.title}
                  </h3>
                </div>
                <ArrowUpRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
