'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { D2C_MEDIA } from './d2cMediaManifest';
import { computeContinuousDoodleScroll } from './d2cMotionUtils';
import { useShowcase } from './ShowcaseContext';
import { useDisableStickyStageLayout } from './usePhoneLayout';

interface FilmScene {
  pct: number;
  label: string;
  title: string;
  caption: string;
  image: string;
  alt: string;
  panXFrom: number;
  panXTo: number;
  panYFrom: number;
  panYTo: number;
}

const FILM_SCENES: FilmScene[] = [
  {
    pct: 18,
    label: 'Ordered',
    title: '01 · Custom Ordered Online',
    caption: 'Select dimensions, weave book & plinth finish tailored to your room.',
    image: D2C_MEDIA.journey[0],
    alt: 'Customer configuring olive modular sofa beside woven fabric swatches on studio desk',
    panXFrom: -1.4,
    panXTo: 1.4,
    panYFrom: 0,
    panYTo: -1.0,
  },
  {
    pct: 34,
    label: 'Verified',
    title: '02 · Checked & Planned',
    caption: 'Workshop engineers verify room measurements and wood joinery drawings.',
    image: D2C_MEDIA.journey[1],
    alt: 'Workshop engineer verifying furniture drawings and wood joinery',
    panXFrom: 1.4,
    panXTo: -1.1,
    panYFrom: -0.7,
    panYTo: 0.7,
  },
  {
    pct: 51,
    label: 'Crafted',
    title: '03 · Handcrafted in India',
    caption: 'Craftspeople weld frames, weave outdoor cords, and double-stitch covers.',
    image: D2C_MEDIA.journey[2],
    alt: 'Artisan hands weaving cord over powder-coated aluminum and solid teak',
    panXFrom: -1.2,
    panXTo: 1.2,
    panYFrom: 0.8,
    panYTo: -0.8,
  },
  {
    pct: 67,
    label: 'Dispatched',
    title: '04 · Corner-Crated Dispatch',
    caption: 'Blanket-wrapped inside custom wooden corner crating with tension straps.',
    image: D2C_MEDIA.journey[3],
    alt: 'Blanket-wrapped sofa modules strapped inside wooden corner crating in delivery van',
    panXFrom: 0,
    panXTo: 0,
    panYFrom: 1.2,
    panYTo: -1.2,
  },
  {
    pct: 84,
    label: 'Delivered',
    title: '05 · Delivered to Your Room',
    caption: 'Carried gently past apartment doorways and lifts directly to your living space.',
    image: D2C_MEDIA.journey[4],
    alt: 'Modular boucle sofa and walnut coffee table inside sunlit architectural living room',
    panXFrom: 1.3,
    panXTo: -1.3,
    panYFrom: -0.5,
    panYTo: 0.7,
  },
  {
    pct: 100,
    label: 'Installed by Us',
    title: "06 · Installed by D'furn Crew",
    caption: 'Two trained specialists level glides, lock modular clips & clear all crating.',
    image: D2C_MEDIA.journey[5],
    alt: 'Two uniformed Dfurn crew members aligning and installing curved olive boucle modular sofa',
    panXFrom: -1.0,
    panXTo: 1.0,
    panYFrom: 0.7,
    panYTo: -0.9,
  },
];

function easeInOutQuart(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

/**
 * Centered Order-to-Installation showcase:
 * - Phase 1 (scroll 0 -> 18%): Displays centered statement; smoothly breathes outward as a clean
 *   rounded architectural aperture expands into the 16:9 image stage (zero jarring distortion).
 * - Phase 2 (scroll 18% -> 100%): Tight, luminous depth-dip optical transitions between stages
 *   (eliminating muddy 50/50 double exposure and overlapping headlines).
 */
export function ProcessJourneySection() {
  const { navigateWithOrigin } = useShowcase();
  const disableSticky = useDisableStickyStageLayout();
  const trackRef = useRef<HTMLElement | null>(null);
  const [scrollProgress01, setScrollProgress01] = useState(0);
  const [manualOverridePct, setManualOverridePct] = useState<number | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) {
      const id = window.requestAnimationFrame(() => setPrefersReducedMotion(true));
      return () => window.cancelAnimationFrame(id);
    }
  }, []);

  useEffect(() => {
    if (disableSticky) return;
    const el = trackRef.current;
    if (!el) return;

    let raf = 0;
    const updateScroll = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 720;
      const scrollable = Math.max(1, rect.height - vh);
      const passed = Math.max(0, Math.min(scrollable, -rect.top));
      const next = passed / scrollable;
      setScrollProgress01(next);
      if (next > 0.025) {
        setManualOverridePct(null);
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [disableSticky]);

  const MORPH_END_SCROLL = 0.18;
  const activeProgress01 = disableSticky
    ? (manualOverridePct ?? FILM_SCENES[0].pct) / 100
    : manualOverridePct !== null
      ? manualOverridePct / 100
      : scrollProgress01;

  const d = computeContinuousDoodleScroll(activeProgress01, 1280, 2460);

  // Clean architectural elevation intro (skipped on ultra-short viewports / reduced motion)
  const rawMorph =
    prefersReducedMotion || disableSticky
      ? 1
      : Math.min(1, Math.max(0, activeProgress01 / MORPH_END_SCROLL));
  const morphT = easeInOutQuart(rawMorph);

  const headlineOpacity = Math.max(0, 1 - morphT * 1.45);
  const headlineScale = 1 + morphT * 0.05;
  const headlineTranslateY = morphT * -36;
  const headlineBlurPx = morphT * 4;

  const stageOpacity = Math.max(0.01, Math.min(1, morphT));
  const stageScale = 0.94 + morphT * 0.06;
  const stageTranslateY = (1 - morphT) * 34;
  const headerOpacity = Math.max(0.01, Math.min(1, (morphT - 0.2) / 0.8));

  const filmProgress01 =
    activeProgress01 <= MORPH_END_SCROLL
      ? 0
      : (activeProgress01 - MORPH_END_SCROLL) / (1 - MORPH_END_SCROLL);

  const continuousStagePos = filmProgress01 * (FILM_SCENES.length - 1);
  const activeIdx = Math.min(
    FILM_SCENES.length - 1,
    Math.max(0, Math.round(continuousStagePos))
  );
  const activeScene = FILM_SCENES[activeIdx] ?? FILM_SCENES[0];

  const jumpToPct = (pct: number) => {
    setManualOverridePct(pct);
    if (disableSticky) return;
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: Math.round(top + (scrollable * pct) / 100),
      behavior: 'smooth',
    });
  };

  return (
    <section
      ref={trackRef}
      id="sec-journey"
      data-testid="d2c-process-journey"
      data-d2c-continuous-zone="true"
      data-d2c-snap-section="true"
      data-d2c-stage-fractions="0,0.18,0.34,0.51,0.67,0.84,1"
      aria-label="Order to installation by D'furn Crew visual film journey"
      className={`relative bg-white text-[#141311] px-5 sm:px-8 lg:px-12 py-8 sm:py-10 lg:py-12 ${
        disableSticky ? '' : 'h-[225svh] lg:h-[275svh]'
      }`}
    >
      {/* Centered Compact Non-Fullscreen Cinema Card */}
      <div
        className={
          disableSticky
            ? 'max-w-[920px] w-full mx-auto'
            : 'sticky top-0 min-h-[100svh] flex items-center justify-center pt-16 pb-6 sm:py-10'
        }
      >
        <div
          data-testid="d2c-journey-card"
          className={`relative overflow-hidden rounded-3xl bg-[#FAF8F5] border border-[#e6e3dd] shadow-[0_20px_54px_rgba(20,19,17,0.07)] max-w-[920px] w-full mx-auto px-4 sm:px-8 py-5 sm:py-6 space-y-3.5 sm:space-y-5 ${
            disableSticky ? '' : 'max-h-[calc(100svh-5.5rem)]'
          }`}
        >
          {/* Phase 1 Center Big Statement Overlay: glides cleanly outward into film aperture */}
          {headlineOpacity > 0.01 ? (
            <div
              data-testid="d2c-journey-intro-headline"
              className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center text-center px-6 will-change-transform"
              style={{
                opacity: headlineOpacity,
                filter: headlineBlurPx > 0.2 ? `blur(${headlineBlurPx.toFixed(1)}px)` : undefined,
                transform: `translate3d(0, ${headlineTranslateY.toFixed(1)}px, 0) scale(${headlineScale.toFixed(3)})`,
              }}
            >
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#FF7700] font-semibold mb-3">
                From order to room installation
              </p>
              <h2 className="text-[clamp(2.2rem,5.2vw,4.15rem)] font-medium tracking-[-0.04em] leading-[1.02] text-[#141311] max-w-2xl">
                Built on order.
                <br />
                <span className="text-[#5c564d]">Installed by us.</span>
              </h2>
              <p className="mt-4 text-[12px] uppercase tracking-[0.14em] text-[#8c8982]">
                Scroll to enter the workshop
              </p>
            </div>
          ) : null}

          {/* Top State Reveal (single clean active label without double-text collisions) */}
          <div
            className="max-w-[720px] mx-auto w-full flex flex-col items-center text-center space-y-2.5"
            style={{ opacity: headerOpacity }}
          >
            <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#FF7700] font-semibold">
              From order to room installation
            </p>

            {/* Crisp Single Active State Headline (never overlaps two words or leaves empty gap) */}
            <div className="relative h-9 sm:h-11 w-full overflow-hidden flex items-center justify-center">
              <p
                key={activeScene.label}
                className="text-[clamp(1.45rem,2.7vw,2.15rem)] font-medium tracking-[-0.03em] leading-none text-[#141311] df-swatch-in"
              >
                {activeScene.label}
              </p>
            </div>

            {/* Clean Top Clickable State Track */}
            <div
              role="group"
              aria-label="Order journey stages"
              className="flex items-center gap-x-4 gap-y-1.5 pt-0.5 overflow-x-auto max-w-full df-no-scrollbar df-mask-edges-x px-2 sm:flex-wrap sm:justify-center sm:[mask-image:none] sm:[-webkit-mask-image:none]"
            >
              {FILM_SCENES.map((st, idx) => {
                const active = morphT > 0.7 && idx === activeIdx;
                const reached = morphT > 0.7 && activeProgress01 >= st.pct / 100 - 0.04;
                return (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => jumpToPct(st.pct)}
                    aria-current={active ? 'step' : undefined}
                    className={`relative shrink-0 pb-1 text-[11px] uppercase tracking-[0.09em] cursor-pointer transition-colors ${
                      active
                        ? 'text-[#141311] font-semibold'
                        : reached
                          ? 'text-[#FF7700] font-medium'
                          : 'text-[#8c8982] hover:text-[#141311]'
                    }`}
                  >
                    <span>{st.label}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 bottom-0 h-[1.5px] bg-[#141311] transition-transform duration-300 origin-center ${
                        active ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Centered 16:9 Cinema Stage lifting smoothly into view as intro headline clears */}
          <div
            data-testid="d2c-doodle-stage"
            className="relative mx-auto w-full max-w-[720px] aspect-[16/9] rounded-2xl overflow-hidden bg-[#141311] border border-[#ded9cf] shadow-md will-change-transform"
            style={{
              opacity: stageOpacity,
              transform:
                morphT < 0.995
                  ? `translate3d(0, ${stageTranslateY.toFixed(1)}px, 0) scale(${stageScale.toFixed(4)})`
                  : undefined,
            }}
          >
            {FILM_SCENES.map((scene, idx) => {
              const lowerIdx = Math.min(FILM_SCENES.length - 1, Math.floor(continuousStagePos));
              const upperIdx = Math.min(FILM_SCENES.length - 1, lowerIdx + 1);
              const rawMix = continuousStagePos - lowerIdx;

              // Parallax depth reel glide across [0.24..0.76]:
              // Both scenes stay full opacity (never fades to empty black or creates double-exposure ghosting);
              // outgoing deepens gently left while incoming glides crisply in with subtle bevel shadow.
              const slideT = easeInOutQuart((rawMix - 0.24) / 0.52);

              let visible = false;
              let zIndex = 1;
              let depthScale = 1.0;
              let slideX = 0;
              let brightness = 1;
              let incomingShadow = false;

              if (idx === lowerIdx) {
                visible = true;
                zIndex = 2;
                const moveT = upperIdx === lowerIdx ? 0 : slideT;
                slideX = -moveT * 16;
                depthScale = 1 - moveT * 0.05;
                brightness = 1 - moveT * 0.34;
              } else if (idx === upperIdx && upperIdx !== lowerIdx && slideT > 0.002) {
                visible = true;
                zIndex = 3;
                slideX = (1 - slideT) * 100;
                depthScale = 1.03 - slideT * 0.03;
                incomingShadow = slideT < 0.98;
              }

              const signedDelta = continuousStagePos - idx;
              const camProgress = Math.max(0, Math.min(1, 0.5 + signedDelta * 0.5));
              const innerScale = 1.01 + camProgress * 0.05;
              const panX = scene.panXFrom + (scene.panXTo - scene.panXFrom) * camProgress;
              const panY = scene.panYFrom + (scene.panYTo - scene.panYFrom) * camProgress;

              return (
                <div
                  key={scene.pct}
                  aria-hidden={idx !== activeIdx}
                  className="absolute inset-0 overflow-hidden will-change-transform"
                  style={{
                    zIndex,
                    opacity: visible ? 1 : 0,
                    pointerEvents: visible ? 'auto' : 'none',
                    filter: brightness < 0.99 ? `brightness(${brightness.toFixed(2)})` : undefined,
                    boxShadow: incomingShadow ? '-24px 0 44px rgba(20, 19, 17, 0.32)' : undefined,
                    transform: `translate3d(${slideX.toFixed(2)}%, 0, 0) scale(${depthScale.toFixed(4)})`,
                    transition:
                      manualOverridePct !== null
                        ? 'transform 460ms cubic-bezier(0.22,1,0.36,1), filter 380ms ease'
                        : undefined,
                  }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      transform: `scale(${innerScale.toFixed(4)}) translate3d(${panX.toFixed(2)}%, ${panY.toFixed(2)}%, 0)`,
                    }}
                  >
                    <Image
                      src={scene.image}
                      alt={scene.alt}
                      fill
                      priority={idx <= 1}
                      sizes="(min-width: 1024px) 720px, 95vw"
                      className="object-cover"
                    />
                  </div>
                </div>
              );
            })}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/78 via-black/30 to-transparent z-20"
            />

            <div className="absolute inset-x-4 bottom-3.5 z-30 flex items-end justify-between gap-4">
              <p className="text-[12.5px] sm:text-[13.5px] text-white/95 line-clamp-1">
                {activeScene.caption}
              </p>
              <Link
                href="/showcase/about"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  navigateWithOrigin('/showcase/about', e.currentTarget);
                }}
                className="shrink-0 text-[11px] font-medium uppercase tracking-[0.08em] text-white/85 hover:text-[#FF7700] border-b border-white/40 hover:border-[#FF7700] pb-0.5 transition-colors whitespace-nowrap"
              >
                Explore about us &rarr;
              </Link>
            </div>
          </div>

          {/* Very Thin, Subtle Bottom Progress Bar Only */}
          <div className="max-w-[720px] mx-auto w-full pt-1">
            <div
              role="progressbar"
              data-testid="d2c-journey-progress"
              aria-label="Order journey progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={d.counterPct}
              className="h-[1.5px] w-full bg-[#141311]/10 overflow-hidden rounded-full"
            >
              <div
                className="h-full bg-[#FF7700]/80 origin-left"
                style={{ transform: `scaleX(${Math.max(0.03, d.progress).toFixed(4)})` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
