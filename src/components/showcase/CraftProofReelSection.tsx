'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { useShowcase } from './ShowcaseContext';
import { useDisableStickyStageLayout } from './usePhoneLayout';

interface CraftStage {
  id: string;
  step: string;
  label: string;
  headline: string;
  craftNote: string;
  tolerance: string;
  toolSpec: string;
  mainImage: string;
  mainAlt: string;
  detailImage: string;
  detailAlt: string;
}

const CRAFT_STAGES: CraftStage[] = [
  {
    id: 'braiding',
    step: '01',
    label: 'Hand-Woven Cords',
    headline: 'Every cord woven tight by hand.',
    craftNote:
      'Artisans weave sun-safe, weather-proof rope directly over powder-coated aluminum frames so outdoor seating stays firm through summers and monsoons.',
    tolerance: '150 kg load tested',
    toolSpec: 'Hand-woven outdoor frame',
    mainImage: D2C_MEDIA.journey[2],
    mainAlt: 'Craftsperson hands weaving braided star rope cord over matte aluminum frame',
    detailImage: D2C_MEDIA.custom.weaveDetail,
    detailAlt: 'Close-up of tightly woven cord pattern',
  },
  {
    id: 'joinery',
    step: '02',
    label: 'Wood & Metal Frames',
    headline: 'Strong wood joints & welded aluminum.',
    craftNote:
      'Dried solid teak joints and full aluminum welds are dry-fitted on precision steel jigs so every corner stays square and creak-free.',
    tolerance: '±1.0 mm accuracy',
    toolSpec: 'Teak & aluminum joinery',
    mainImage: D2C_MEDIA.trust.bwTigJoinery,
    mainAlt: 'Close-up of artisan fitting solid wood joint next to welded aluminum frame',
    detailImage: '/showcase/cutaways/frame-hardwood.jpg',
    detailAlt: 'Close-up of seasoned hardwood corner frame and support webbing',
  },
  {
    id: 'tailoring',
    step: '03',
    label: 'In-House Stitching',
    headline: 'Double-stitched seams along every curve.',
    craftNote:
      'Experienced tailors sew heavy upholstery fabrics and piped edges on industrial machines so cushions hold their clean shape for years.',
    tolerance: '6-ply bonded thread',
    toolSpec: 'Ahmedabad sewing bench',
    mainImage: D2C_MEDIA.trust.bwBenchStitching,
    mainAlt: 'Tailor hands guiding fabric piping under sewing machine foot',
    detailImage: '/showcase/cutaways/stitch-boucle-seam.jpg',
    detailAlt: 'Finished tailored fabric seam closeup',
  },
  {
    id: 'plaque',
    step: '04',
    label: 'Final Quality Check',
    headline: '14-point check before protective packing.',
    craftNote:
      'Before leaving our floor, every piece is checked for balance, stitch tension, and finish, then blanket-wrapped and linked to your Order ID.',
    tolerance: '14/14 bench checks',
    toolSpec: 'Order-linked QC sign-off',
    mainImage: D2C_MEDIA.journey[3],
    mainAlt: 'Blanket-wrapped sofa packed safely inside protective wooden crating',
    detailImage: '/showcase/cutaways/foam-triple-density.jpg',
    detailAlt: 'Multi-layer supportive seat foam cutaway',
  },
];

function computeStageClip(index: number, continuousPos: number): string {
  if (index === 0) return 'inset(0% 0% 0% 0% round 16px)';
  // Reveals smoothly from bottom-right diagonal aperture / chamfered vertical wipe as scroll enters index
  const reveal = Math.max(0, Math.min(1, (continuousPos - (index - 0.85)) / 0.85));
  if (reveal <= 0) return 'inset(100% 0% 0% 0% round 28px)';
  const topPct = ((1 - reveal) * 100).toFixed(2);
  const sidePct = ((1 - reveal) * 10).toFixed(2);
  const radius = Math.round(16 + (1 - reveal) * 28);
  return `inset(${topPct}% ${sidePct}% 0% ${sidePct}% round ${radius}px)`;
}

/**
 * Scroll-scrubbed Morphing Handcraft Showcase:
 * Continuously morphs primary workshop craft photography with geometric clip-path wipes,
 * counter-gliding secondary macro detail loupes, and rotating bench telemetry.
 */
export function CraftProofReelSection() {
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
      : progress01 * (CRAFT_STAGES.length - 1);
  const activeIdx = Math.min(
    CRAFT_STAGES.length - 1,
    Math.max(0, Math.round(continuousPos))
  );
  const active = CRAFT_STAGES[activeIdx] ?? CRAFT_STAGES[0];

  const jumpToStage = (idx: number) => {
    setManualIdx(idx);
    if (disableSticky) return;
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const frac = idx / Math.max(1, CRAFT_STAGES.length - 1);
    window.scrollTo({
      top: Math.round(top + scrollable * frac),
      behavior: 'smooth',
    });
  };

  // Continuous orbit motion for floating secondary macro craft loupe
  const loupeShiftY = Math.round(Math.sin(continuousPos * Math.PI * 0.65) * -18);
  const loupeShiftX = Math.round((continuousPos / (CRAFT_STAGES.length - 1) - 0.5) * -28);

  return (
    <section
      ref={trackRef}
      id="sec-craft-reel"
      data-testid="d2c-craft-proof-reel"
      data-d2c-snap-section="true"
      data-d2c-stage-fractions="0,0.333333,0.666667,1"
      aria-label="Dynamic handcrafting workshop morph showcase"
      className={`relative bg-[#FAF8F5] text-[#141311] border-y border-[#e6e3dd] ${
        disableSticky ? '' : 'h-[215svh] lg:h-[260svh]'
      }`}
    >
      <div
        data-testid="d2c-craft-proof-stage"
        className={
          disableSticky
            ? 'px-5 sm:px-8 py-10 overflow-hidden'
            : 'sticky top-0 h-[100svh] min-h-[540px] max-h-[900px] flex flex-col justify-between lg:justify-center px-5 sm:px-8 lg:px-12 pt-20 pb-6 sm:py-8 lg:py-8 overflow-hidden'
        }
      >
        <div className="max-w-[1440px] w-full mx-auto h-full lg:h-auto flex flex-col justify-between lg:block space-y-2.5 sm:space-y-4 lg:space-y-5">
          {/* Top Telemetry Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-[#FF7700] font-semibold truncate">
                Handcrafted at our Ahmedabad &amp; Pithampur benches
              </p>
              <div className="flex items-baseline gap-2.5">
                <span className="text-[11.5px] sm:text-[12px] font-semibold tabular-nums text-[#726d64] shrink-0">
                  STAGE {active.step} / 0{CRAFT_STAGES.length}
                </span>
                <span className="text-[12.5px] sm:text-[13px] font-medium text-[#141311] truncate">{active.label}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto -mx-5 px-5 lg:mx-0 lg:px-0 df-no-scrollbar df-mask-edges-x pb-0.5 lg:flex-wrap lg:overflow-visible lg:pb-0 lg:[mask-image:none] lg:[-webkit-mask-image:none]">
              {CRAFT_STAGES.map((st, idx) => {
                const selected = idx === activeIdx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => jumpToStage(idx)}
                    className={`shrink-0 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[10.5px] sm:text-[11px] font-medium transition-all cursor-pointer df-squash-press ${
                      selected
                        ? 'bg-[#141311] text-white'
                        : 'bg-white border border-[#d6d0c6] text-[#5c564d] hover:border-[#141311] hover:text-[#141311]'
                    }`}
                  >
                    {st.step} · {st.label.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Morph Canvas + Floating Detail Loupe */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 lg:gap-10 items-center">
            {/* Left Typography & Animated Bench Spec */}
            <div className="lg:col-span-5 space-y-2.5 sm:space-y-4 lg:space-y-5">
              <div className="relative overflow-hidden min-h-[42px] sm:min-h-[72px] lg:min-h-[125px] flex items-end">
                <h2
                  key={active.id}
                  className="text-[clamp(1.25rem,4.6vw,3.1rem)] font-medium tracking-[-0.035em] leading-[1.08] lg:leading-[1.06] text-[#141311] transition-all duration-300"
                >
                  {active.headline}
                </h2>
              </div>

              <p className="text-[12.5px] sm:text-[15.5px] leading-snug sm:leading-relaxed text-[#4b4842] max-w-md line-clamp-2 sm:line-clamp-none">
                {active.craftNote}
              </p>

              <div className="grid grid-cols-2 gap-2 sm:gap-3 pt-0.5 sm:pt-1 max-w-md">
                <div className="rounded-xl bg-white border border-[#e6e3dd] px-2.5 py-2 sm:px-3.5 sm:py-3 space-y-0.5">
                  <span className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] text-[#726d64] block">
                    Bench Standard
                  </span>
                  <strong className="text-[12px] sm:text-[13.5px] font-semibold text-[#141311] block truncate">
                    {active.tolerance}
                  </strong>
                </div>
                <div className="rounded-xl bg-white border border-[#e6e3dd] px-2.5 py-2 sm:px-3.5 sm:py-3 space-y-0.5">
                  <span className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] text-[#726d64] block">
                    Workshop Method
                  </span>
                  <strong className="text-[12px] sm:text-[13px] font-semibold text-[#141311] block truncate">
                    {active.toolSpec}
                  </strong>
                </div>
              </div>

              <div className="pt-0.5 sm:pt-1 flex items-center gap-4">
                <Link
                  href="/showcase/about"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    navigateWithOrigin('/showcase/about', e.currentTarget);
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] sm:text-[12px] font-medium text-[#141311] border-b border-[#141311] hover:text-[#FF7700] hover:border-[#FF7700] pb-0.5 transition-colors"
                >
                  <span>Explore more about us</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right: Continuous Clip-Path Morphing Frame + Parallaxed Macro Detail Loupe */}
            <div className="lg:col-span-7 relative h-[205px] min-[375px]:h-[245px] sm:h-[320px] lg:h-[465px]">
              <div className="relative w-full sm:w-[92%] sm:ml-auto h-full rounded-2xl overflow-hidden bg-[#141311] border border-[#e6e3dd] shadow-lg">
                {CRAFT_STAGES.map((st, idx) => {
                  const localDist = Math.abs(continuousPos - idx);
                  const zoomScale = 1 + Math.min(0.08, localDist * 0.04);
                  return (
                    <div
                      key={st.id}
                      className="absolute inset-0 will-change-transform"
                      style={{
                        clipPath: computeStageClip(idx, continuousPos),
                        zIndex: idx + 1,
                        transform: `scale(${zoomScale.toFixed(4)})`,
                        transition: manualIdx !== null ? 'clip-path 480ms cubic-bezier(0.22,1,0.36,1), transform 480ms ease-out' : undefined,
                      }}
                    >
                      <Image
                        src={st.mainImage}
                        alt={st.mainAlt}
                        fill
                        sizes="(min-width: 1024px) 48vw, 95vw"
                        className="object-cover"
                      />
                    </div>
                  );
                })}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent z-20" />
                <div className="absolute right-4 bottom-3.5 z-30 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 text-[11px] font-medium text-[#141311] shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-[#FF7700]" aria-hidden="true" />
                  <span>{active.label}</span>
                </div>
              </div>

              {/* Orbiting Secondary Detail Card gliding inversely on scroll */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-0 bottom-6 z-30 w-40 lg:w-48 aspect-[4/3] rounded-xl overflow-hidden border-2 border-white shadow-2xl bg-[#141311]"
                style={{
                  transform: `translate3d(${loupeShiftX}px, ${loupeShiftY}px, 0)`,
                  transition: manualIdx !== null ? 'transform 480ms cubic-bezier(0.22,1,0.36,1)' : undefined,
                }}
              >
                <Image
                  key={active.detailImage}
                  src={active.detailImage}
                  alt={active.detailAlt}
                  fill
                  sizes="192px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>

          {/* Continuous Scroll Morph Progress Bar */}
          <div className="h-[2px] w-full bg-[#e6e3dd] overflow-hidden rounded-full">
            <div
              className="h-full bg-[#FF7700] origin-left"
              style={{
                transform: `scaleX(${Math.max(0.06, continuousPos / (CRAFT_STAGES.length - 1)).toFixed(4)})`,
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
