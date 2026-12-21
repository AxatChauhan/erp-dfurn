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
  'M 90 296 C 180 248, 280 326, 460 282 C 620 248, 760 320, 955 274 C 1130 232, 1280 322, 1455 276 C 1630 232, 1790 320, 1975 274 C 2100 244, 2210 292, 2310 264';

/**
 * Literal 5-scene continuous-scroll SVG Doodle Journey:
 * Customer clicking order on laptop -> workshop team stamping spec -> artisan welding & weaving ->
 * delivery van on the road -> happy customer relaxing on the finished piece at home.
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

  // Continuous literal animation curves per chapter
  const cursorX = 330 - 52 * d.sketchDrawFraction;
  const cursorY = 186 - 30 * d.sketchDrawFraction;
  const clickPulse = Math.max(0, Math.min(1, (d.sketchDrawFraction - 0.55) / 0.45));
  const stampDropY = -18 * (1 - d.caliperDrawFraction);
  const truckOffsetX = -24 + d.crateDrawFraction * 72;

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
        {/* Minimal top telemetry bar */}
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

        {/* Continuous Panoramic Literal Storyline Doodle Mural */}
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
            {/* Guide spline + continuous orange progress spline */}
            <path
              d={PANORAMIC_SPLINE}
              stroke="#cfcac0"
              strokeWidth="2.4"
              strokeDasharray="8 8"
              strokeLinecap="round"
            />
            <path
              d={PANORAMIC_SPLINE}
              stroke="#FF7700"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray={d.pathTotalLength}
              strokeDashoffset={d.pathDashOffset}
            />

            {/* SCENE 1 (x ~ 220): CUSTOMER CLICKING ORDER ON A LAPTOP */}
            <g opacity={0.4 + 0.6 * d.sketchDrawFraction}>
              {/* Customer person seated at desk */}
              <circle cx="136" cy="96" r="18" fill="#ffffff" stroke="#141311" strokeWidth="2.5" />
              <path
                d="M 104 196 C 104 146, 122 128, 138 128 C 158 128, 168 144, 174 166 L 204 166"
                stroke="#141311"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Desk surface */}
              <path d="M 94 202 H 348" stroke="#141311" strokeWidth="2.4" strokeLinecap="round" />

              {/* Open laptop showing miniature sofa + BUY button */}
              <rect x="208" y="88" width="118" height="86" rx="8" fill="#ffffff" stroke="#141311" strokeWidth="2.5" />
              <path d="M 196 174 H 338 L 328 202 H 204 Z" fill="#f7f6f4" stroke="#141311" strokeWidth="2.2" strokeLinejoin="round" />
              {/* Tiny sofa inside laptop screen */}
              <path
                d="M 226 134 C 224 114, 238 106, 266 106 C 294 106, 308 114, 306 134 Z"
                fill="#141311"
                fillOpacity="0.08"
                stroke="#141311"
                strokeWidth="2"
              />
              {/* Clickable orange ORDER button on screen */}
              <rect x="242" y="144" width="52" height="18" rx="9" fill="#FF7700" />
              <text x="268" y="156.5" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700">
                ORDER
              </text>

              {/* Click ripple + moving doodle cursor arrow */}
              <circle
                cx="274"
                cy="153"
                r={8 + clickPulse * 14}
                stroke="#FF7700"
                strokeWidth="2"
                strokeOpacity={1 - clickPulse * 0.85}
              />
              <g transform={`translate(${cursorX}, ${cursorY})`}>
                <path
                  d="M 0 0 L 4 18 L 9 13 L 16 20 L 19 17 L 12 10 L 17 6 Z"
                  fill="#141311"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </g>

              {/* Order confirmation ticket popping out */}
              <g transform={`translate(${350}, ${118 - clickPulse * 18})`} opacity={0.3 + 0.7 * clickPulse}>
                <rect x="0" y="0" width="44" height="32" rx="5" fill="#ffffff" stroke="#FF7700" strokeWidth="2.2" />
                <path d="M 0 4 L 22 18 L 44 4" stroke="#FF7700" strokeWidth="2" strokeLinecap="round" />
              </g>
            </g>

            {/* SCENE 2 (x ~ 710): WORKSHOP ENGINEER RECEIVING & STAMPING SPEC */}
            <g opacity={0.32 + 0.68 * d.caliperDrawFraction}>
              {/* Drafting bench + spec clipboard */}
              <path d="M 558 202 H 842" stroke="#141311" strokeWidth="2.4" strokeLinecap="round" />
              <rect x="646" y="72" width="154" height="128" rx="8" fill="#ffffff" stroke="#141311" strokeWidth="2.4" />
              <rect x="698" y="64" width="50" height="14" rx="4" fill="#141311" />
              {/* Blueprint lines inside clipboard */}
              <path d="M 672 134 C 670 112, 686 102, 722 102 C 758 102, 774 112, 772 134 Z" stroke="#141311" strokeWidth="2" />
              <path d="M 672 152 H 772 M 678 147 L 672 152 L 678 157 M 766 147 L 772 152 L 766 157" stroke="#FF7700" strokeWidth="2" strokeLinecap="round" />

              {/* Workshop engineer figure in cap receiving spec */}
              <circle cx="598" cy="100" r="17" fill="#ffffff" stroke="#141311" strokeWidth="2.4" />
              <path d="M 580 92 H 622" stroke="#FF7700" strokeWidth="3" strokeLinecap="round" />
              <path d="M 572 198 C 572 150, 586 130, 602 130 C 618 130, 628 146, 636 164 L 664 156" stroke="#141311" strokeWidth="2.4" strokeLinecap="round" />

              {/* Stamped verified seal dropping cleanly onto spec */}
              <g transform={`translate(768, ${166 + stampDropY})`}>
                <circle cx="0" cy="0" r="18" fill="#FF7700" />
                <path d="M -7 0 L -2 5 L 8 -5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>

            {/* SCENE 3 (x ~ 1200): ARTISAN WELDING FRAME & WEAVING CORDS */}
            <g opacity={0.32 + 0.68 * d.loomDrawFraction}>
              {/* Workshop table & aluminum sofa frame jig */}
              <path d="M 1054 202 H 1346" stroke="#141311" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 1188 198 V 126 H 1320 V 198" stroke="#141311" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {/* Hand-braided rope weave criss-crossing onto the frame */}
              <g
                stroke="#FF7700"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray={220}
                strokeDashoffset={220 * (1 - d.loomDrawFraction)}
              >
                <path d="M 1204 134 L 1244 190 M 1228 134 L 1268 190 M 1252 134 L 1292 190" />
                <path d="M 1244 134 L 1204 190 M 1268 134 L 1228 190 M 1292 134 L 1252 190" stroke="#141311" />
              </g>

              {/* Artisan with welding helmet & handheld torch */}
              <rect x="1088" y="80" width="32" height="36" rx="8" fill="#141311" />
              <rect x="1096" y="92" width="18" height="10" rx="2" fill="#FF7700" />
              <path
                d="M 1078 198 C 1078 150, 1090 130, 1106 130 C 1122 130, 1134 146, 1144 162 L 1178 142"
                stroke="#141311"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Welding torch & live radiating orange sparks at frame corner */}
              <circle cx="1186" cy="134" r={5 + 4 * d.loomDrawFraction} fill="#FF7700" />
              <g
                transform={`translate(1186, 134) scale(${0.6 + 0.55 * d.loomDrawFraction})`}
                stroke="#FF7700"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M -18 -16 L -30 -26 M 16 -16 L 28 -26 M -18 14 L -30 22 M 18 14 L 30 22" />
              </g>
            </g>

            {/* SCENE 4 (x ~ 1690): LOADED DELIVERY VAN SPEEDING ON ROAD */}
            <g opacity={0.32 + 0.68 * d.crateDrawFraction}>
              {/* Flat highway line */}
              <path d="M 1538 206 H 1848" stroke="#141311" strokeWidth="2.2" strokeLinecap="round" />

              {/* Moving express van with visible crated sofa inside cutaway */}
              <g transform={`translate(${1592 + truckOffsetX}, 0)`}>
                {/* Wind speed streaks */}
                <path d="M -38 118 H -12 M -48 138 H -16 M -34 158 H -10" stroke="#FF7700" strokeWidth="2.2" strokeLinecap="round" />
                {/* Cargo bay */}
                <rect x="0" y="92" width="128" height="96" rx="8" fill="#ffffff" stroke="#141311" strokeWidth="2.6" />
                {/* Crated sofa loaded inside */}
                <path d="M 24 158 C 22 134, 36 124, 62 124 C 88 124, 102 134, 100 158 Z" fill="#FF7700" fillOpacity="0.2" stroke="#FF7700" strokeWidth="2" />
                <path d="M 18 114 H 110 M 18 168 H 110" stroke="#cfcac0" strokeWidth="1.6" strokeDasharray="4 4" />
                {/* Cab */}
                <path d="M 128 118 H 168 L 188 148 V 188 H 128 Z" fill="#ffffff" stroke="#141311" strokeWidth="2.6" strokeLinejoin="round" />
                <path d="M 138 128 H 162 L 174 148 H 138 Z" fill="#f7f6f4" stroke="#141311" strokeWidth="1.8" />
                {/* Spinning spoked wheels */}
                <g transform={`translate(38, 194) rotate(${d.compassDeg * 2.5})`}>
                  <circle cx="0" cy="0" r="14" fill="#141311" />
                  <path d="M -7 0 H 7 M 0 -7 V 7" stroke="#ffffff" strokeWidth="2" />
                </g>
                <g transform={`translate(154, 194) rotate(${d.compassDeg * 2.5})`}>
                  <circle cx="0" cy="0" r="14" fill="#141311" />
                  <path d="M -7 0 H 7 M 0 -7 V 7" stroke="#ffffff" strokeWidth="2" />
                </g>
              </g>
            </g>

            {/* SCENE 5 (x ~ 2180): HAPPY CUSTOMER RELAXING ON DELIVERED FURNITURE AT HOME */}
            <g opacity={0.32 + 0.68 * d.sunBeamScale}>
              {/* Open home arch + floor */}
              <path
                d="M 2058 206 V 98 C 2058 46, 2302 46, 2302 98 V 206"
                stroke="#141311"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M 2028 206 H 2332" stroke="#141311" strokeWidth="2.2" strokeLinecap="round" />

              {/* Delivered luxury curved sofa */}
              <path
                d="M 2086 190 C 2082 146, 2108 128, 2158 128 H 2228 C 2274 128, 2290 146, 2286 190 Z"
                fill="#FF7700"
                fillOpacity="0.14"
                stroke="#141311"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />

              {/* Happy customer comfortably seated on the sofa holding a warm mug */}
              <circle cx="2162" cy="108" r="15" fill="#ffffff" stroke="#141311" strokeWidth="2.4" />
              {/* Happy smile */}
              <path d="M 2156 111 Q 2162 117 2168 111" stroke="#FF7700" strokeWidth="2" strokeLinecap="round" />
              {/* Relaxed leaning torso & arm holding cup */}
              <path
                d="M 2162 123 C 2162 146, 2184 154, 2210 154 M 2168 136 L 2198 134"
                stroke="#141311"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <rect x="2198" y="124" width="12" height="12" rx="2" fill="#FF7700" />
              {/* Steam wisps above warm tea mug */}
              <path d="M 2201 119 Q 2199 113 2202 108 M 2207 119 Q 2205 113 2208 108" stroke="#FF7700" strokeWidth="1.6" strokeLinecap="round" />

              {/* Radiant celebration rays & home warmth */}
              <g
                transform={`translate(2180, 74) scale(${0.5 + 0.5 * d.sunBeamScale})`}
                stroke="#FF7700"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M 0 -30 V -16 M -48 -20 L -36 -10 M 48 -20 L 36 -10" />
              </g>
            </g>

            {/* 5 Station Nodes along the panoramic spline */}
            {STATIONS.map((st, idx) => {
              const reached = d.counterPct >= st.pct;
              const yPos = idx % 2 === 0 ? 280 : 274;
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
