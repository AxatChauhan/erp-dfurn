'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { useShowcase } from './ShowcaseContext';
import { useDisableStickyStageLayout } from './usePhoneLayout';

interface CinematicChapter {
  id: string;
  num: string;
  kicker: string;
  headline: string;
  narrative: string;
  specChip: string;
  ctaLabel: string;
  ctaHref: string;
  bgImage: string;
  bgAlt: string;
  insetImage: string;
  insetAlt: string;
}

const CHAPTERS: CinematicChapter[] = [
  {
    id: 'story',
    num: '01',
    kicker: 'Our Story',
    headline: 'Made in our own Indian workshops.',
    narrative:
      'D\'furn designs and builds custom sofas, beds, outdoor seating, and desks inside our Ahmedabad and Pithampur factories, with no middlemen or showroom markups.',
    specChip: 'Ahmedabad & Pithampur · Direct from workshop',
    ctaLabel: 'Explore more about us',
    ctaHref: '/showcase/about',
    bgImage: D2C_MEDIA.trust.spaceAhmedabadResidence,
    bgAlt: 'Architectural residence living room featuring Serene Curve Modular Sofa',
    insetImage: D2C_MEDIA.pages.aboutWorkshop,
    insetAlt: 'Craftsman checking furniture measurements at workshop bench',
  },
  {
    id: 'process',
    num: '02',
    kicker: 'Our Process',
    headline: '14-point quality check before shipping.',
    narrative:
      'Every frame passes solid wood joinery or welded aluminum checks on our workshop floor and is linked to your Order ID before protective packing.',
    specChip: '±1 mm accuracy · Checked in-house',
    ctaLabel: 'About how we build',
    ctaHref: '/showcase/about',
    bgImage: D2C_MEDIA.trust.bwTigJoinery,
    bgAlt: 'Craftsperson fitting timber and aluminum furniture frame',
    insetImage: D2C_MEDIA.journey[3],
    insetAlt: 'Blanket-wrapped furniture packed safely for dispatch',
  },
  {
    id: 'materials',
    num: '03',
    kicker: 'Our Materials',
    headline: 'All-weather frames, solid wood & tough fabrics.',
    narrative:
      'We build with rust-proof outdoor aluminum, dried solid hardwoods, easy-clean textured weaves, and sun-safe outdoor cords made for Indian homes and monsoons.',
    specChip: '17 fabric books · 5-year frame warranty',
    ctaLabel: 'Explore finishes',
    ctaHref: '/showcase/products',
    bgImage: D2C_MEDIA.rigidity.waterBeading,
    bgAlt: 'Water beading cleanly across tightly woven performance upholstery',
    insetImage: D2C_MEDIA.custom.swatchesFlatlay,
    insetAlt: 'Curated tactile fabric and rope swatch library',
  },
  {
    id: 'spaces',
    num: '04',
    kicker: 'Client Spaces',
    headline: 'Built for homes, resorts & offices.',
    narrative:
      'From city apartments to coastal terraces and work studios, every order arrives safely packed with pan-India room installation by our team.',
    specChip: 'GST tax invoice · Custom ±10 mm sizing',
    ctaLabel: 'Browse all pieces',
    ctaHref: '/showcase/products',
    bgImage: D2C_MEDIA.trust.spaceVillaTerrace,
    bgAlt: 'Coastal villa terrace furnished with terracotta daybed and woven armchairs',
    insetImage: D2C_MEDIA.trust.spaceWorkplaceStudy,
    insetAlt: 'Work studio furnished with walnut desk and chair',
  },
];

/**
 * Cinematic Full-Bleed Scroll Storyline (zero static PPT boxes):
 * Full-bleed cross-morphing backdrop photography, parallaxed foreground detail vignette,
 * and smooth vertical typographic transitions driven directly by scroll depth.
 */
export function BrandStoryAndSpacesSection() {
  const { navigateWithOrigin } = useShowcase();
  const disableSticky = useDisableStickyStageLayout();
  const trackRef = useRef<HTMLElement | null>(null);
  const [progress01, setProgress01] = useState(0);
  const [manualIdx, setManualIdx] = useState<number | null>(null);

  useEffect(() => {
    if (disableSticky) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const passed = Math.max(0, Math.min(scrollable, -rect.top));
      setProgress01(passed / scrollable);
      setManualIdx(null);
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
  }, [disableSticky]);

  const continuousPos = disableSticky
    ? manualIdx ?? 0
    : manualIdx !== null
      ? manualIdx
      : progress01 * (CHAPTERS.length - 1);
  const activeIdx = Math.min(
    CHAPTERS.length - 1,
    Math.max(0, Math.round(continuousPos))
  );
  const current = CHAPTERS[activeIdx] ?? CHAPTERS[0];

  const jumpToChapter = (idx: number) => {
    setManualIdx(idx);
    if (disableSticky) return;
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const frac = idx / Math.max(1, CHAPTERS.length - 1);
    window.scrollTo({
      top: Math.round(top + scrollable * frac),
      behavior: 'smooth',
    });
  };

  // Multi-plane parallax travel for background & offset inset vignette
  const insetDriftY = Math.round((continuousPos - 1.5) * -14);

  return (
    <section
      ref={trackRef}
      id="sec-brand-story"
      data-testid="d2c-brand-story-section"
      data-d2c-snap-section="true"
      data-d2c-stage-fractions="0,0.333333,0.666667,1"
      aria-label="Scrollable D'furn story, process, materials, and client spaces"
      className={`relative bg-[#141311] text-white ${
        disableSticky ? '' : 'h-[215svh] lg:h-[280svh]'
      }`}
    >
      <div
        data-testid="d2c-brand-story-stage"
        className={
          disableSticky
            ? 'relative overflow-hidden flex flex-col justify-between gap-6 px-5 sm:px-8 py-12'
            : 'sticky top-0 h-[100svh] min-h-[540px] max-h-[900px] overflow-hidden flex flex-col justify-between gap-3 px-5 sm:px-8 lg:px-12 pt-20 pb-6 sm:py-10'
        }
      >
        {/* Layer 1: Full-Bleed Cross-Morphing Backdrop with Continuous Zoom */}
        {CHAPTERS.map((ch, idx) => {
          const dist = Math.abs(continuousPos - idx);
          const opacity = Math.max(0, 1 - dist * 1.15);
          const scale = 1.02 + Math.min(0.08, dist * 0.05);
          return (
            <div
              key={ch.id}
              aria-hidden={idx !== activeIdx}
              className="pointer-events-none absolute inset-0"
              style={{
                opacity,
                transform: `scale(${scale.toFixed(4)})`,
                transition: manualIdx !== null ? 'opacity 500ms ease, transform 500ms ease' : undefined,
              }}
            >
              <Image
                src={ch.bgImage}
                alt={ch.bgAlt}
                fill
                sizes="100vw"
                className="object-cover"
              />
            </div>
          );
        })}

        {/* Atmospheric Asymmetric Scrim for Razor-Sharp Editorial Type */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#141311]/92 via-[#141311]/68 to-[#141311]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141311]/85 via-transparent to-[#141311]/50"
        />

        {/* Top Chapter Progress Rail */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
            <span className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.15em] text-[#FF7700] font-semibold truncate">
              Inside D&apos;furn · Storyline
            </span>
            <span className="text-[11.5px] sm:text-[12px] font-medium text-white/75 tabular-nums shrink-0 whitespace-nowrap">
              {current.num} / 0{CHAPTERS.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto -mx-5 px-5 lg:mx-0 lg:px-0 df-no-scrollbar df-mask-edges-x pb-0.5 lg:overflow-visible lg:pb-0 lg:[mask-image:none] lg:[-webkit-mask-image:none]">
            {CHAPTERS.map((ch, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={ch.id}
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => jumpToChapter(idx)}
                  className={`shrink-0 px-3 py-1 rounded-full text-[11px] uppercase tracking-[0.09em] transition-all cursor-pointer df-squash-press ${
                    active
                      ? 'bg-[#FF7700] text-white font-semibold'
                      : 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  {ch.kicker}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Editorial Stage: Animated Vertical Morph Headlines + Parallaxed Foreground Plate */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-center my-auto">
          {/* Left Floating Animated Story Track */}
          <div className="lg:col-span-7 relative min-h-[195px] sm:min-h-[250px] flex items-center">
            {CHAPTERS.map((ch, idx) => {
              const offset = idx - continuousPos;
              const dist = Math.abs(offset);
              const opacity = Math.max(0, 1 - dist * 1.4);
              const translateY = offset * 48;
              const isVisible = opacity > 0.05;
              return (
                <div
                  key={ch.id}
                  aria-hidden={idx !== activeIdx}
                  className={`w-full space-y-4 ${
                    idx === activeIdx ? 'relative z-20' : 'absolute inset-x-0 z-10 pointer-events-none'
                  }`}
                  style={{
                    opacity,
                    transform: `translate3d(0, ${translateY.toFixed(1)}px, 0)`,
                    visibility: isVisible ? 'visible' : 'hidden',
                    transition: manualIdx !== null ? 'opacity 420ms ease, transform 420ms cubic-bezier(0.22,1,0.36,1)' : undefined,
                  }}
                >
                  <div className="inline-flex items-center gap-2.5 text-[11.5px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                    <span className="tabular-nums">{ch.num}</span>
                    <span className="w-6 h-[1px] bg-[#FF7700]/70" aria-hidden="true" />
                    <span>{ch.kicker}</span>
                  </div>

                  <h2 className="text-[clamp(1.45rem,5.8vw,3.5rem)] font-normal tracking-[-0.035em] leading-[1.08] lg:leading-[1.06] text-white max-w-2xl">
                    {ch.headline}
                  </h2>

                  <p className="text-[13.5px] sm:text-[16px] leading-snug sm:leading-relaxed text-white/82 max-w-xl line-clamp-3 sm:line-clamp-none">
                    {ch.narrative}
                  </p>

                  <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-3 sm:gap-4">
                    <Link
                      href={ch.ctaHref}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        navigateWithOrigin(ch.ctaHref, e.currentTarget);
                      }}
                      className="inline-flex items-center gap-2 px-5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-white text-[#141311] hover:bg-[#FF7700] hover:text-white text-[11px] sm:text-[11.5px] uppercase tracking-[0.1em] font-semibold transition-colors"
                    >
                      <span>{ch.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <span className="text-[11.5px] sm:text-[12px] text-white/70">{ch.specChip}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Multi-Plane Parallaxed Architectural Detail Frame */}
          <div className="flex lg:col-span-5 justify-end w-full">
            <div
              className="relative w-full lg:max-w-[390px] h-[145px] min-[375px]:h-[175px] sm:h-[220px] lg:h-auto lg:aspect-[4/3] rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-[#1f1e1b]"
              style={{
                transform: `translate3d(0, ${insetDriftY}px, 0)`,
                transition: manualIdx !== null ? 'transform 450ms cubic-bezier(0.22,1,0.36,1)' : undefined,
              }}
            >
              {CHAPTERS.map((ch, idx) => {
                const dist = Math.abs(continuousPos - idx);
                const opacity = Math.max(0, 1 - dist * 1.25);
                return (
                  <div
                    key={`inset-${ch.id}`}
                    className="absolute inset-0"
                    style={{
                      opacity,
                      transition: manualIdx !== null ? 'opacity 450ms ease' : undefined,
                    }}
                  >
                    <Image
                      src={ch.insetImage}
                      alt={ch.insetAlt}
                      fill
                      sizes="390px"
                      className="object-cover"
                    />
                  </div>
                );
              })}
              <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/75 to-transparent flex items-center justify-between text-[11px] text-white/90">
                <span>{current.kicker}</span>
                <span className="tabular-nums text-white/65">
                  {current.num} / 0{CHAPTERS.length}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Linear Scrubber */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto space-y-2">
          <div className="h-[2px] w-full bg-white/15 overflow-hidden rounded-full">
            <div
              className="h-full bg-[#FF7700] origin-left"
              style={{
                transform: `scaleX(${Math.max(0.06, continuousPos / (CHAPTERS.length - 1)).toFixed(4)})`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 text-[10.5px] sm:text-[11px] text-white/65">
            <Link
              href="/showcase/about"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                navigateWithOrigin('/showcase/about', e.currentTarget);
              }}
              className="hover:text-[#FF7700] transition-colors"
            >
              Ahmedabad &amp; Pithampur Workshops · Explore about us &rarr;
            </Link>
            <span>5-Year Structural Frame &amp; Weld Warranty</span>
            <span className="hidden sm:inline">Residential, Villa &amp; Hospitality Commissions</span>
          </div>
        </div>
      </div>
    </section>
  );
}
