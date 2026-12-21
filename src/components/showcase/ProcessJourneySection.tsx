'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { computeJourneyDoodleState } from './d2cMotionUtils';

interface JourneyMilestone {
  pct: number;
  code: string;
  label: string;
  title: string;
  description: string;
  sketchTag: string;
}

const MILESTONES: JourneyMilestone[] = [
  {
    pct: 0,
    code: '01 · SKETCH',
    label: 'Ordered',
    title: 'You select your piece and finish.',
    description:
      'Choose silhouette, weave, rope shade, powder coat, and exact floorplan proportions online or with our studio.',
    sketchTag: 'Silhouette & swatch brief locked',
  },
  {
    pct: 25,
    code: '02 · SPEC SHEET',
    label: 'Received',
    title: 'Order logged directly into the workshop.',
    description:
      'Our engineers verify L × B × H mm clearance, textile batches, and stair access before cutting a single frame.',
    sketchTag: 'CNC tube & loom batch queued',
  },
  {
    pct: 50,
    code: '03 · BUILD',
    label: 'Crafted',
    title: 'Welded, woven, and upholstered by hand.',
    description:
      'Every aluminum joint is 360 TIG-welded, braided in tension, cushioned, and tailored inside our workshop.',
    sketchTag: 'Hand-braided tension & upholstery',
  },
  {
    pct: 75,
    code: '04 · TRANSIT',
    label: 'Dispatched',
    title: 'Multi-point check & protective crating.',
    description:
      'Each completed piece clears structural and finish sign-off before scheduled insured dispatch across India.',
    sketchTag: '18-point QC seal & timber crate',
  },
  {
    pct: 100,
    code: '05 · HOME',
    label: 'Delivered',
    title: 'Placed, unwrapped, and lived in.',
    description:
      'White-glove setup in your home or terrace, ready for quiet mornings and years of gathering.',
    sketchTag: 'Room setup & care walkthrough',
  },
];

const DOODLE_PATH = 'M 54 344 C 146 286, 198 358, 286 322 C 374 286, 424 352, 514 316 C 600 282, 650 344, 728 314';

function StationMiniGlyph({ index, active }: { index: number; active: boolean }) {
  const stroke = active ? '#ffffff' : '#141311';
  switch (index) {
    case 0:
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 17l4.5-1.2L19 5.3a1.8 1.8 0 0 0-2.5-2.5L6 13.3 4 17z" />
          <path d="M14.5 5.5l2.5 2.5" />
        </svg>
      );
    case 1:
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="5" width="16" height="14" rx="2" />
          <path d="M8 10h8M8 14h5" />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8l16 8M4 16l16-8M9 4v16M15 4v16" />
        </svg>
      );
    case 3:
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" />
          <circle cx="7" cy="18" r="1.8" />
          <circle cx="17" cy="18" r="1.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 11l8-6 8 6v8H4z" />
          <path d="M9.5 19v-5h5v5" />
        </svg>
      );
  }
}

/**
 * Transforming central SVG doodle scene matching each 0 -> 100 milestone.
 */
function HeroDoodleMorph({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg key="doodle-0" viewBox="0 0 560 250" className="w-full h-full" fill="none" aria-hidden="true">
        {/* Hand-drawn sketchpad corner frame */}
        <rect x="64" y="28" width="320" height="190" rx="12" stroke="#141311" strokeWidth="2" strokeDasharray="6 6" className="df-doodle-stroke" style={{ '--dlen': 1020 } as React.CSSProperties} />
        {/* Curved sofa doodle silhouette */}
        <path
          d="M 108 158 C 102 114, 134 92, 198 92 L 268 92 C 328 92, 348 118, 342 158 Z"
          stroke="#141311"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="df-doodle-stroke"
          style={{ '--dlen': 640 } as React.CSSProperties}
        />
        <path
          d="M 118 158 L 118 176 M 330 158 L 330 176 M 136 124 C 175 130, 265 130, 314 124"
          stroke="#141311"
          strokeWidth="2"
          strokeLinecap="round"
          className="df-doodle-stroke"
          style={{ '--dlen': 260 } as React.CSSProperties}
        />
        {/* Floating swatch cards + drafting pencil in #FF7700 */}
        <g className="df-doodle-float">
          <rect x="412" y="42" width="84" height="36" rx="8" fill="#ffffff" stroke="#FF7700" strokeWidth="2" />
          <circle cx="430" cy="60" r="8" fill="#737D61" />
          <path d="M 446 56 H 482 M 446 64 H 474" stroke="#141311" strokeWidth="1.8" strokeLinecap="round" />

          <rect x="424" y="92" width="84" height="36" rx="8" fill="#ffffff" stroke="#141311" strokeWidth="1.8" />
          <circle cx="442" cy="110" r="8" fill="#B96449" />
          <path d="M 458 106 H 494 M 458 114 H 486" stroke="#141311" strokeWidth="1.8" strokeLinecap="round" />

          <path
            d="M 358 188 L 418 134 L 430 146 L 370 200 L 352 204 Z"
            fill="#FF7700"
            fillOpacity="0.14"
            stroke="#FF7700"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  }

  if (index === 1) {
    return (
      <svg key="doodle-1" viewBox="0 0 560 250" className="w-full h-full" fill="none" aria-hidden="true">
        {/* Blueprint board */}
        <rect x="90" y="34" width="380" height="178" rx="10" fill="#ffffff" stroke="#141311" strokeWidth="2" className="df-doodle-stroke" style={{ '--dlen': 1120 } as React.CSSProperties} />
        {/* Orthographic sofa elevation + dimension extension lines */}
        <path
          d="M 155 152 L 155 104 C 155 92, 166 86, 182 86 L 328 86 C 344 86, 355 92, 355 104 L 355 152 Z"
          stroke="#141311"
          strokeWidth="2.2"
          className="df-doodle-stroke"
          style={{ '--dlen': 520 } as React.CSSProperties}
        />
        <path d="M 180 120 H 330 M 170 152 V 164 M 340 152 V 164" stroke="#141311" strokeWidth="1.8" strokeLinecap="round" />
        {/* Orange caliper dimension arrows */}
        <g stroke="#FF7700" strokeWidth="1.8" strokeLinecap="round" className="df-doodle-stroke" style={{ '--dlen': 340 } as React.CSSProperties}>
          <path d="M 155 184 H 355 M 163 179 L 155 184 L 163 189 M 347 179 L 355 184 L 347 189" />
          <path d="M 128 86 V 152 M 123 94 L 128 86 L 133 94 M 123 144 L 128 152 L 133 144" />
        </g>
        {/* Rotating compass dial + verified stamp */}
        <g className="df-doodle-float">
          <circle cx="415" cy="96" r="30" stroke="#FF7700" strokeWidth="2" strokeDasharray="5 4" />
          <path d="M 404 96 L 412 104 L 428 86" stroke="#FF7700" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="382" y="142" width="66" height="22" rx="11" fill="#141311" />
          <path d="M 396 153 H 434" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (index === 2) {
    return (
      <svg key="doodle-2" viewBox="0 0 560 250" className="w-full h-full" fill="none" aria-hidden="true">
        {/* Hand-braided rope loom crisscross grid on left */}
        <g stroke="#141311" strokeWidth="2.2" strokeLinecap="round" className="df-doodle-stroke" style={{ '--dlen': 420 } as React.CSSProperties}>
          <rect x="86" y="48" width="170" height="150" rx="14" />
          <path d="M 106 68 L 236 178 M 136 68 L 236 152 M 106 94 L 206 178" />
          <path d="M 236 68 L 106 178 M 206 68 L 106 152 M 236 94 L 136 178" stroke="#FF7700" strokeOpacity="0.82" />
        </g>
        {/* TIG welding torch + arc sparks on right */}
        <g className="df-doodle-stroke" style={{ '--dlen': 380 } as React.CSSProperties}>
          <path d="M 304 176 L 444 176 L 462 126" stroke="#141311" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 366 64 L 336 112 L 324 126" stroke="#141311" strokeWidth="3" strokeLinecap="round" />
          <circle cx="322" cy="134" r="8" fill="#FF7700" />
        </g>
        <g className="df-doodle-float" stroke="#FF7700" strokeWidth="2.2" strokeLinecap="round">
          <path d="M 304 120 L 292 108 M 342 124 L 358 112 M 302 146 L 286 150 M 342 146 L 356 156" />
          <path d="M 398 78 C 424 72, 444 88, 438 110" stroke="#141311" strokeDasharray="4 4" />
        </g>
      </svg>
    );
  }

  if (index === 3) {
    return (
      <svg key="doodle-3" viewBox="0 0 560 250" className="w-full h-full" fill="none" aria-hidden="true">
        {/* Protective timber crate sketch */}
        <g stroke="#141311" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="df-doodle-stroke" style={{ '--dlen': 640 } as React.CSSProperties}>
          <rect x="88" y="64" width="150" height="128" rx="6" fill="#ffffff" />
          <path d="M 88 106 H 238 M 88 148 H 238 M 112 64 L 214 192" />
        </g>
        {/* Quality check badge */}
        <g className="df-doodle-float">
          <circle cx="228" cy="72" r="24" fill="#FF7700" />
          <path d="M 218 72 L 225 79 L 239 64" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        {/* India transit route dotted arc + dispatch truck doodle */}
        <path
          d="M 264 166 C 322 92, 396 92, 466 152"
          stroke="#FF7700"
          strokeWidth="2.4"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="df-doodle-stroke"
          style={{ '--dlen': 300 } as React.CSSProperties}
        />
        <g stroke="#141311" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="df-doodle-stroke" style={{ '--dlen': 280 } as React.CSSProperties}>
          <path d="M 358 148 H 432 V 180 H 358 Z M 432 158 H 458 L 470 170 V 180 H 432" fill="#ffffff" />
          <circle cx="380" cy="184" r="8" fill="#141311" />
          <circle cx="450" cy="184" r="8" fill="#141311" />
        </g>
        <circle cx="468" cy="150" r="6" fill="#FF7700" />
      </svg>
    );
  }

  return (
    <svg key="doodle-4" viewBox="0 0 560 250" className="w-full h-full" fill="none" aria-hidden="true">
      {/* Architectural sunlit living arch + placed sofa & side table doodle */}
      <path
        d="M 134 204 V 96 C 134 48, 426 48, 426 96 V 204"
        stroke="#141311"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="df-doodle-stroke"
        style={{ '--dlen': 720 } as React.CSSProperties}
      />
      <path d="M 86 204 H 474" stroke="#141311" strokeWidth="2" strokeLinecap="round" />
      {/* Finished sofa + wire table inside room */}
      <path
        d="M 164 186 C 160 144, 186 126, 236 126 H 314 C 360 126, 378 146, 374 186 Z"
        fill="#FF7700"
        fillOpacity="0.14"
        stroke="#141311"
        strokeWidth="2.4"
        strokeLinejoin="round"
        className="df-doodle-stroke"
        style={{ '--dlen': 520 } as React.CSSProperties}
      />
      <path d="M 388 164 H 442 M 396 164 L 404 198 H 426 L 434 164" stroke="#141311" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Warm sunlight beams & celebratory sparkles */}
      <g className="df-doodle-float" stroke="#FF7700" strokeWidth="2" strokeLinecap="round">
        <path d="M 280 28 V 44 M 214 40 L 222 54 M 346 40 L 338 54" />
        <path d="M 412 134 V 146 M 406 140 H 418" />
        <path d="M 118 118 V 130 M 112 124 H 124" />
      </g>
    </svg>
  );
}

/**
 * Sticky 0-100 SVG Doodle Journey showcase: replaces static photos with
 * continuous path drawing and transforming architectural line-art milestones.
 */
export function ProcessJourneySection() {
  const trackRef = useRef<HTMLElement | null>(null);
  const [progressPct, setProgressPct] = useState(0);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const passed = Math.max(0, Math.min(scrollable, -rect.top));
      const pct = Math.round((passed / scrollable) * 100);
      setProgressPct(pct);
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

  const doodleState = computeJourneyDoodleState(progressPct, 960);
  const activeIdx = doodleState.activeIndex;
  const current = MILESTONES[activeIdx] ?? MILESTONES[0];

  const jumpToMilestone = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY + idx * window.innerHeight);
    window.scrollTo({ top, behavior: 'smooth' });
  };

  return (
    <section
      ref={trackRef}
      id="sec-journey"
      data-testid="d2c-process-journey"
      aria-label="Order to delivery doodle journey from 0 to 100"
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
          {/* Left counter + step copy */}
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

            {/* Interactive milestone bar */}
            <div className="space-y-3">
              <div className="h-[2px] w-full bg-[#e6e3dd] overflow-hidden">
                <div
                  className="h-full bg-[#FF7700] origin-left transition-transform duration-150"
                  style={{ transform: `scaleX(${(progressPct / 100).toFixed(3)})` }}
                />
              </div>

              <div className="flex items-center justify-between gap-1 text-[11px] uppercase tracking-[0.08em]">
                {MILESTONES.map((m, i) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => jumpToMilestone(i)}
                    className={`cursor-pointer transition-colors ${
                      i === activeIdx
                        ? 'text-[#FF7700] font-semibold'
                        : i < activeIdx
                          ? 'text-[#141311]'
                          : 'text-[#726d64] hover:text-[#141311]'
                    }`}
                  >
                    {m.label}
                  </button>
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

          {/* Right Zero-Photo SVG Doodle Journey Stage */}
          <div
            data-testid="d2c-doodle-stage"
            className="lg:col-span-7 w-full min-w-0 relative h-[320px] sm:h-[400px] lg:h-[clamp(370px,58vh,520px)] df-doodle-paper border border-[#e6e3dd] rounded-2xl overflow-hidden flex flex-col justify-between p-5 sm:p-7"
          >
            {/* Drafting header strip */}
            <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.12em]">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#e6e3dd] text-[#141311] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#FF7700]" aria-hidden="true" />
                {current.code}
              </span>
              <span className="text-[#726d64] font-medium hidden sm:inline">
                {current.sketchTag}
              </span>
            </div>

            {/* Morphing Central Vector Illustration */}
            <div className="relative flex-1 min-h-0 my-2">
              <HeroDoodleMorph index={activeIdx} />
            </div>

            {/* Continuous Hand-Drawn Route Line + 5 Transforming Station Glyphs */}
            <div className="relative pt-3">
              <svg
                viewBox="0 0 780 68"
                className="w-full h-14 overflow-visible"
                aria-hidden="true"
              >
                <g transform="translate(0, -295)">
                  <path
                    d={DOODLE_PATH}
                    fill="none"
                    stroke="#cfcac0"
                    strokeWidth="2.2"
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                  />
                  <path
                    d={DOODLE_PATH}
                    fill="none"
                    stroke="#FF7700"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeDasharray={doodleState.pathTotalLength}
                    strokeDashoffset={doodleState.pathDashOffset}
                  />
                </g>
              </svg>

              <div className="relative -mt-12 grid grid-cols-5 gap-2">
                {MILESTONES.map((m, idx) => {
                  const isActive = idx === activeIdx;
                  const reached = doodleState.milestoneReached[idx] || idx <= activeIdx;
                  return (
                    <button
                      key={m.pct}
                      type="button"
                      onClick={() => jumpToMilestone(idx)}
                      aria-label={`${m.pct}% ${m.label}`}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      <span
                        className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-300 ${
                          isActive
                            ? 'bg-[#FF7700] border-[#FF7700] scale-110 shadow-md'
                            : reached
                              ? 'bg-white border-[#FF7700]'
                              : 'bg-white border-[#cfcac0] group-hover:border-[#141311]'
                        }`}
                      >
                        <StationMiniGlyph index={idx} active={isActive} />
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${
                          isActive ? 'text-[#FF7700]' : 'text-[#4b4842]'
                        }`}
                      >
                        {String(m.pct).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
