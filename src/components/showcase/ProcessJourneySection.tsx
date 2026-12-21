'use client';

import React, { useEffect, useRef, useState } from 'react';
import { computeContinuousDoodleScroll } from './d2cMotionUtils';

const STATIONS = [
  { pct: 0, label: 'Ordered', x: 220 },
  { pct: 25, label: 'Received', x: 710 },
  { pct: 50, label: 'Crafted', x: 1200 },
  { pct: 75, label: 'Dispatched', x: 1690 },
  { pct: 100, label: 'Delivered', x: 2180 },
];

const PANORAMIC_SPLINE =
  'M 90 292 C 180 232, 260 322, 460 278 C 610 245, 760 318, 955 268 C 1130 222, 1280 318, 1455 270 C 1630 224, 1790 316, 1975 268 C 2100 236, 2210 288, 2310 256';

/**
 * Continuous-scroll 0-100 SVG Doodle Journey:
 * Minimal text (counter + 5 single-word milestones) paired with a single unbroken
 * panoramic architectural doodle mural that scrubs continuously from Ordered to Delivered.
 */
export function ProcessJourneySection() {
  const trackRef = useRef<HTMLElement | null>(null);
  const [progress01, setProgress01] = useState(0);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const passed = Math.max(0, Math.min(scrollable, -rect.top));
      setProgress01(passed / scrollable);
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

  const d = computeContinuousDoodleScroll(progress01, 1280, 2460);
  const viewBoxX = Math.round(d.panX * 10) / 10;

  return (
    <section
      ref={trackRef}
      id="sec-journey"
      data-testid="d2c-process-journey"
      data-d2c-snap-section="true"
      data-d2c-continuous-zone="true"
      aria-label="Continuous 0 to 100 order-to-delivery doodle journey"
      className="relative bg-white text-[#141311]"
      style={{ height: '380svh' }}
    >
      <div className="sticky top-0 h-[100svh] flex flex-col justify-between px-5 sm:px-8 lg:px-12 py-8 sm:py-10 overflow-hidden">
        {/* Minimal top telemetry bar: counter + 5 one-word checkpoints */}
        <div className="max-w-[1440px] mx-auto w-full space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                From order to living space
              </p>
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="d2c-journey-counter"
                  className="text-[clamp(2.75rem,5vw,4.5rem)] font-medium tracking-[-0.05em] leading-none tabular-nums"
                >
                  {String(d.counterPct).padStart(2, '0')}
                </span>
                <span className="text-[16px] text-[#7c766d] tabular-nums">/ 100</span>
              </div>
            </div>

            <div className="flex-1 min-w-[260px] max-w-2xl space-y-2.5">
              <div className="h-[2px] w-full bg-[#e6e3dd] overflow-hidden">
                <div
                  className="h-full bg-[#FF7700] origin-left"
                  style={{ transform: `scaleX(${d.progress.toFixed(4)})` }}
                />
              </div>
              <div className="grid grid-cols-5 gap-2 text-[11px] uppercase tracking-[0.09em]">
                {STATIONS.map((st) => {
                  const active = d.counterPct >= st.pct;
                  return (
                    <span
                      key={st.label}
                      className={active ? 'text-[#FF7700] font-semibold' : 'text-[#726d64]'}
                    >
                      {st.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Panoramic SVG Doodle Mural (zero discrete swaps) */}
        <div
          data-testid="d2c-doodle-stage"
          className="max-w-[1440px] mx-auto w-full flex-1 min-h-0 mt-5 df-doodle-paper border border-[#e6e3dd] rounded-2xl overflow-hidden flex items-center"
        >
          <svg
            viewBox={`${viewBoxX} 0 1120 380`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full"
            fill="none"
            aria-hidden="true"
          >
            {/* Background continuous guide trail */}
            <path
              d={PANORAMIC_SPLINE}
              stroke="#cfcac0"
              strokeWidth="2.4"
              strokeDasharray="8 8"
              strokeLinecap="round"
            />
            {/* Continuous orange doodle pen path synchronized to scroll progress */}
            <path
              d={PANORAMIC_SPLINE}
              stroke="#FF7700"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray={d.pathTotalLength}
              strokeDashoffset={d.pathDashOffset}
            />

            {/* CHAPTER 1 (x=220): ORDERED: Curved sofa silhouette sketch + floating swatch rings */}
            <g opacity={0.35 + 0.65 * d.sketchDrawFraction}>
              <rect
                x="110"
                y="62"
                width="220"
                height="156"
                rx="14"
                stroke="#141311"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              <path
                d="M 142 178 C 138 134, 166 112, 220 112 C 274 112, 302 134, 298 178 Z"
                stroke="#141311"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={460}
                strokeDashoffset={460 * (1 - d.sketchDrawFraction)}
              />
              <path
                d="M 156 178 V 196 M 284 178 V 196 M 168 148 H 272"
                stroke="#141311"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="364" cy="96" r="14" fill="#ffffff" stroke="#FF7700" strokeWidth="2.4" />
              <circle cx="364" cy="96" r="6" fill="#737D61" />
              <circle cx="392" cy="134" r="14" fill="#ffffff" stroke="#141311" strokeWidth="2.2" />
              <circle cx="392" cy="134" r="6" fill="#B96449" />
            </g>

            {/* CHAPTER 2 (x=710): RECEIVED: Orthographic blueprint caliper + rotating compass */}
            <g opacity={0.28 + 0.72 * d.caliperDrawFraction}>
              <rect
                x="565"
                y="64"
                width="290"
                height="156"
                rx="10"
                fill="#ffffff"
                fillOpacity="0.72"
                stroke="#141311"
                strokeWidth="2"
              />
              <path
                d="M 615 168 V 118 C 615 104, 628 98, 646 98 H 742 C 760 98, 773 104, 773 118 V 168 Z"
                stroke="#141311"
                strokeWidth="2.4"
                strokeDasharray={460}
                strokeDashoffset={460 * (1 - d.caliperDrawFraction)}
              />
              {/* Orange caliper extension ticks */}
              <path
                d="M 615 194 H 773 M 623 189 L 615 194 L 623 199 M 765 189 L 773 194 L 765 199"
                stroke="#FF7700"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 592 98 V 168 M 587 106 L 592 98 L 597 106 M 587 160 L 592 168 L 597 160"
                stroke="#FF7700"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Continuous scroll-rotated drafting gear */}
              <g transform={`translate(812, 128) rotate(${d.compassDeg})`}>
                <circle cx="0" cy="0" r="24" stroke="#FF7700" strokeWidth="2" strokeDasharray="5 4" />
                <path d="M 0 -16 V 16 M -16 0 H 16" stroke="#141311" strokeWidth="1.8" strokeLinecap="round" />
              </g>
            </g>

            {/* CHAPTER 3 (x=1200): CRAFTED: Crisscross braided loom + TIG welding sparks */}
            <g opacity={0.28 + 0.72 * d.loomDrawFraction}>
              <rect
                x="1055"
                y="68"
                width="148"
                height="148"
                rx="14"
                stroke="#141311"
                strokeWidth="2.4"
              />
              <g
                stroke="#141311"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray={320}
                strokeDashoffset={320 * (1 - d.loomDrawFraction)}
              >
                <path d="M 1075 88 L 1183 196 M 1105 88 L 1183 166 M 1075 118 L 1153 196" />
              </g>
              <g
                stroke="#FF7700"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray={320}
                strokeDashoffset={320 * (1 - d.loomDrawFraction)}
              >
                <path d="M 1183 88 L 1075 196 M 1153 88 L 1075 166 M 1183 118 L 1105 196" />
              </g>

              {/* TIG torch + radiating arc sparks */}
              <path
                d="M 1246 192 H 1344 L 1360 144"
                stroke="#141311"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 1304 82 L 1272 134"
                stroke="#141311"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle
                cx="1266"
                cy="144"
                r={5 + 4 * d.loomDrawFraction}
                fill="#FF7700"
              />
              <g
                stroke="#FF7700"
                strokeWidth="2.2"
                strokeLinecap="round"
                transform={`translate(1266, 144) scale(${0.65 + 0.45 * d.loomDrawFraction})`}
              >
                <path d="M -22 -18 L -34 -28 M 18 -18 L 32 -28 M -24 12 L -38 18 M 20 12 L 34 22" />
              </g>
            </g>

            {/* CHAPTER 4 (x=1690): DISPATCHED: Timber crate + transit arc + rotating wheels */}
            <g opacity={0.28 + 0.72 * d.crateDrawFraction}>
              <g stroke="#141311" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1552" y="88" width="126" height="120" rx="8" fill="#ffffff" />
                <path d="M 1552 128 H 1678 M 1552 168 H 1678 M 1572 88 L 1658 208" />
              </g>
              <circle cx="1668" cy="96" r="20" fill="#FF7700" />
              <path
                d="M 1659 96 L 1665 102 L 1677 89"
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Rolling delivery vehicle */}
              <g transform={`translate(${1712 + d.crateDrawFraction * 36}, 0)`}>
                <path
                  d="M 0 156 H 76 V 192 H 0 Z M 76 168 H 104 L 118 182 V 192 H 76"
                  fill="#ffffff"
                  stroke="#141311"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <g transform={`translate(22, 198) rotate(${d.compassDeg * 2})`}>
                  <circle cx="0" cy="0" r="10" fill="#141311" />
                  <path d="M -5 0 H 5 M 0 -5 V 5" stroke="#ffffff" strokeWidth="1.6" />
                </g>
                <g transform={`translate(94, 198) rotate(${d.compassDeg * 2})`}>
                  <circle cx="0" cy="0" r="10" fill="#141311" />
                  <path d="M -5 0 H 5 M 0 -5 V 5" stroke="#ffffff" strokeWidth="1.6" />
                </g>
              </g>
            </g>

            {/* CHAPTER 5 (x=2180): DELIVERED: Sunlit living arch + finished lounge + sparkles */}
            <g opacity={0.28 + 0.72 * d.sunBeamScale}>
              <path
                d="M 2070 216 V 110 C 2070 60, 2290 60, 2290 110 V 216"
                stroke="#141311"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeDasharray={520}
                strokeDashoffset={520 * (1 - d.sunBeamScale)}
              />
              <path d="M 2028 216 H 2332" stroke="#141311" strokeWidth="2.2" strokeLinecap="round" />
              <path
                d="M 2096 198 C 2092 158, 2116 142, 2162 142 H 2224 C 2266 142, 2280 158, 2276 198 Z"
                fill="#FF7700"
                fillOpacity="0.16"
                stroke="#141311"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <g
                transform={`translate(2180, 96) scale(${0.45 + 0.55 * d.sunBeamScale})`}
                stroke="#FF7700"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <path d="M 0 -44 V -28 M -46 -32 L -34 -20 M 46 -32 L 34 -20" />
                <path d="M 102 42 V 56 M 95 49 H 109" />
                <path d="M -112 32 V 46 M -119 39 H -105" />
              </g>
            </g>

            {/* 5 Station Nodes along the panoramic spline */}
            {STATIONS.map((st, idx) => {
              const reached = d.counterPct >= st.pct;
              const yPos = idx % 2 === 0 ? 276 : 268;
              return (
                <g key={st.pct} transform={`translate(${st.x}, ${yPos})`}>
                  <circle
                    cx="0"
                    cy="0"
                    r={reached ? 16 : 12}
                    fill={reached ? '#FF7700' : '#ffffff'}
                    stroke={reached ? '#FF7700' : '#cfcac0'}
                    strokeWidth="2.4"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill={reached ? '#ffffff' : '#4b4842'}
                    fontSize="10"
                    fontWeight="700"
                  >
                    {String(st.pct).padStart(2, '0')}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
