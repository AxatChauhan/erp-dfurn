'use client';

import React, { useEffect, useRef } from 'react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import { easeInOutCubic } from './d2cMotionUtils';

export interface ParsedProductDimensions {
  lengthMm: number;
  breadthMm: number;
  heightMm: number;
  lengthIn: number;
  breadthIn: number;
  heightIn: number;
}

export function parseProductDimensions(dimensionsText: string): ParsedProductDimensions {
  const nums = Array.from(dimensionsText.matchAll(/(\d+(?:\.\d+)?)/g)).map((m) =>
    Math.round(Number(m[1]))
  );
  const lengthMm = nums[0] && nums[0] > 0 ? nums[0] : 2200;
  const breadthMm = nums[1] && nums[1] > 0 ? nums[1] : 960;
  const heightMm = nums[2] && nums[2] > 0 ? nums[2] : 760;

  return {
    lengthMm,
    breadthMm,
    heightMm,
    lengthIn: Math.round(lengthMm / 25.4),
    breadthIn: Math.round(breadthMm / 25.4),
    heightIn: Math.round(heightMm / 25.4),
  };
}

type SchematicArchetype = 'sofa' | 'daybed' | 'chair' | 'table' | 'bed' | 'storage' | 'pouf';

function resolveArchetype(product: D2CProduct): SchematicArchetype {
  const raw = `${product.kind ?? ''} ${product.collectionCategory ?? ''} ${product.rangeSlug} ${product.name}`.toLowerCase();
  if (/bed(?!side)/.test(raw) && !/daybed/.test(raw)) return 'bed';
  if (/daybed|lounger|chaise/.test(raw)) return 'daybed';
  if (/pouf|ottoman/.test(raw)) return 'pouf';
  if (/console|cabinet|credenza|nightstand|bedside|storage/.test(raw)) return 'storage';
  if (/table|desk/.test(raw)) return 'table';
  if (/chair|stool/.test(raw)) return 'chair';
  return 'sofa';
}

function FrontElevationDrawing({ archetype }: { archetype: SchematicArchetype }) {
  switch (archetype) {
    case 'table':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="64" y="42" width="112" height="10" rx="3" fill="#ffffff" />
          <path d="M 78 52 L 88 124 M 162 52 L 152 124 M 96 52 L 106 124 M 144 52 L 134 124" fill="none" />
          <path d="M 86 124 H 154" fill="none" />
        </g>
      );
    case 'chair':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 78 30 C 78 20, 162 20, 162 30 L 156 80 H 84 Z" fill="#ffffff" />
          <rect x="74" y="76" width="92" height="18" rx="7" fill="#ffffff" />
          <path d="M 84 94 L 78 126 M 156 94 L 162 126" fill="none" />
          <path d="M 78 62 H 68 V 86 H 74 M 162 62 H 172 V 86 H 166" fill="none" />
        </g>
      );
    case 'daybed':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 52 54 C 52 40, 188 40, 188 54 V 78 H 52 Z" fill="#ffffff" />
          <rect x="46" y="76" width="148" height="24" rx="10" fill="#ffffff" />
          <rect x="68" y="54" width="38" height="22" rx="6" fill="#ffffff" />
          <rect x="134" y="54" width="38" height="22" rx="6" fill="#ffffff" />
          <path d="M 62 100 L 58 120 M 178 100 L 182 120" fill="none" />
        </g>
      );
    case 'bed':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="52" y="28" width="136" height="58" rx="6" fill="#ffffff" />
          <rect x="50" y="84" width="140" height="26" rx="5" fill="#ffffff" />
          <rect x="64" y="64" width="52" height="20" rx="5" fill="#ffffff" />
          <rect x="124" y="64" width="52" height="20" rx="5" fill="#ffffff" />
          <path d="M 60 110 V 124 M 180 110 V 124" fill="none" />
        </g>
      );
    case 'storage':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="56" y="38" width="128" height="66" rx="3" fill="#ffffff" />
          <line x1="120" y1="38" x2="120" y2="104" />
          <path d="M 76 58 V 82 M 164 58 V 82 M 72 104 L 68 124 M 168 104 L 172 124" fill="none" />
        </g>
      );
    case 'pouf':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="120" cy="70" rx="50" ry="18" fill="#ffffff" />
          <path d="M 70 70 V 110 C 70 124, 170 124, 170 110 V 70" fill="#ffffff" />
          <ellipse cx="120" cy="70" rx="50" ry="18" fill="none" />
        </g>
      );
    case 'sofa':
    default:
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 60 44 C 60 32, 180 32, 180 44 V 80 H 60 Z" fill="#ffffff" />
          <rect x="48" y="76" width="144" height="30" rx="12" fill="#ffffff" />
          <path d="M 48 64 C 48 56, 60 56, 60 66 V 104 M 192 64 C 192 56, 180 56, 180 66 V 104" fill="#ffffff" />
          <path d="M 68 106 V 120 M 172 106 V 120" fill="none" />
        </g>
      );
  }
}

function SideElevationDrawing({ archetype }: { archetype: SchematicArchetype }) {
  switch (archetype) {
    case 'table':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="48" y="54" width="264" height="10" rx="3" fill="#ffffff" />
          <path d="M 76 64 L 94 128 M 284 64 L 266 128 M 114 64 L 130 128 M 246 64 L 230 128" fill="none" />
          <path d="M 90 128 H 270" fill="none" />
        </g>
      );
    case 'chair':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 98 34 L 116 86 H 236" fill="none" />
          <path d="M 92 34 C 92 26, 114 26, 124 44 L 136 86" fill="#ffffff" />
          <rect x="108" y="78" width="136" height="20" rx="8" fill="#ffffff" />
          <path d="M 118 98 L 110 130 M 234 98 L 242 130" fill="none" />
        </g>
      );
    case 'daybed':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="44" y="80" width="272" height="26" rx="11" fill="#ffffff" />
          <path d="M 58 80 C 66 56, 110 56, 118 80 Z" fill="#ffffff" />
          <path d="M 242 80 C 250 56, 294 56, 302 80 Z" fill="#ffffff" />
          <path d="M 68 106 L 62 126 M 292 106 L 298 126" fill="none" />
        </g>
      );
    case 'bed':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="48" y="34" width="20" height="78" rx="4" fill="#ffffff" />
          <rect x="68" y="76" width="242" height="32" rx="5" fill="#ffffff" />
          <rect x="74" y="64" width="54" height="14" rx="5" fill="#ffffff" />
          <path d="M 60 112 V 126 M 298 108 V 126" fill="none" />
        </g>
      );
    case 'storage':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <rect x="44" y="48" width="272" height="58" rx="3" fill="#ffffff" />
          <line x1="134" y1="48" x2="134" y2="106" />
          <line x1="226" y1="48" x2="226" y2="106" />
          <path d="M 64 106 L 60 128 M 296 106 L 300 128" fill="none" />
        </g>
      );
    case 'pouf':
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="180" cy="72" rx="76" ry="18" fill="#ffffff" />
          <path d="M 104 72 V 112 C 104 126, 256 126, 256 112 V 72" fill="#ffffff" />
          <ellipse cx="180" cy="72" rx="76" ry="18" fill="none" />
        </g>
      );
    case 'sofa':
    default:
      return (
        <g stroke="#141311" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 46 54 C 46 42, 314 42, 314 54 V 84 H 46 Z" fill="#ffffff" />
          <rect x="34" y="78" width="292" height="28" rx="13" fill="#ffffff" />
          <line x1="132" y1="78" x2="132" y2="106" />
          <line x1="228" y1="78" x2="228" y2="106" />
          <path d="M 56 106 V 122 M 304 106 V 122" fill="none" />
        </g>
      );
  }
}

function DimensionBracket({
  x1,
  x2,
  y,
  primaryMm,
  secondaryIn,
  captionPosition = 'below',
}: {
  x1: number;
  x2: number;
  y: number;
  primaryMm: number;
  secondaryIn: number;
  captionPosition?: 'above' | 'below';
}) {
  const cx = (x1 + x2) / 2;
  const textY1 = captionPosition === 'above' ? y - 16 : y + 18;
  const textY2 = captionPosition === 'above' ? y - 5 : y + 30;
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke="#9a948a" strokeWidth="1" />
      <line x1={x1} y1={y - 5} x2={x1} y2={y + 5} stroke="#9a948a" strokeWidth="1" />
      <line x1={x2} y1={y - 5} x2={x2} y2={y + 5} stroke="#9a948a" strokeWidth="1" />
      <text
        x={cx}
        y={textY1}
        textAnchor="middle"
        fontSize="11"
        fontWeight="500"
        className="tabular-nums"
      >
        <tspan fill="#141311">{primaryMm}/</tspan>
        <tspan fill="#8f897f">{secondaryIn}</tspan>
      </text>
      <text x={cx} y={textY2} textAnchor="middle" fontSize="10.5">
        <tspan fill="#141311">mm/</tspan>
        <tspan fill="#8f897f">inch</tspan>
      </text>
    </g>
  );
}

export interface ProductDimensionsSectionProps {
  product: D2CProduct;
  overrideDimensions?: string;
  pieceCount?: number;
  pieceSummary?: string;
  doorwayMinMm?: number;
}

/**
 * Two-column technical orthographic Dimensions section rendered beneath the
 * PDP product showcase, matching the dual mm/inch architectural schematic layout
 * with Castlery Overall vs Modular Pieces + dfurn-d2c-main doorway clearance check.
 */
export function ProductDimensionsSection({
  product,
  overrideDimensions,
  pieceCount = 1,
  pieceSummary,
  doorwayMinMm,
}: ProductDimensionsSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const animatingRef = useRef(false);
  const cooldownUntilRef = useRef(0);

  const displayDimensions = overrideDimensions ?? product.dimensions;
  const dims = parseProductDimensions(displayDimensions);
  const archetype = resolveArchetype(product);
  const minDoorway = doorwayMinMm ?? Math.min(dims.breadthMm, dims.heightMm) + 40;

  // Gentle arrival snap on desktop wheel scroll so the full schematics + fit bar frame cleanly in view
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const easeScrollTo = (targetY: number, durationMs = 460) => {
      const startY = window.scrollY;
      const diff = targetY - startY;
      if (Math.abs(diff) < 4) return;
      animatingRef.current = true;
      cooldownUntilRef.current = Date.now() + durationMs + 320;
      const startedAt = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startedAt) / durationMs);
        window.scrollTo({ top: startY + diff * easeInOutCubic(t), behavior: 'instant' });
        if (t < 1) {
          window.requestAnimationFrame(step);
        } else {
          animatingRef.current = false;
        }
      };

      window.requestAnimationFrame(step);
    };

    const onWheel = (e: WheelEvent) => {
      if (window.innerWidth < 1024 || window.innerHeight < 620 || e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 2) return;
      const el = sectionRef.current;
      if (!el) return;

      if (animatingRef.current) {
        e.preventDefault();
        return;
      }
      if (Date.now() < cooldownUntilRef.current) return;

      const vh = window.innerHeight || 720;
      const stickyBar = document.querySelector<HTMLElement>('[data-testid="d2c-pdp-sticky-bar"]');
      const barH = stickyBar ? Math.round(stickyBar.getBoundingClientRect().height) : 64;
      const navbarOffset = e.deltaY < 0 ? 64 : 0;
      const sectionTop = Math.round(el.getBoundingClientRect().top + window.scrollY);
      const snapTargetY = Math.max(0, sectionTop - barH - navbarOffset);
      const y = window.scrollY;

      const approachingDown =
        e.deltaY > 0 && y >= snapTargetY - vh * 0.48 && y < snapTargetY - 10;
      const approachingUp =
        e.deltaY < 0 && y > snapTargetY + 18 && y <= snapTargetY + el.offsetHeight * 0.48;

      if (approachingDown || approachingUp) {
        e.preventDefault();
        easeScrollTo(snapTargetY);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <section
      ref={sectionRef}
      data-testid="d2c-pdp-dimensions"
      aria-label="Product dimensions schematic"
      className="bg-white border-t border-[#e6e3dd] pt-5 sm:pt-6 scroll-mt-16 lg:h-[calc(100svh-4rem)] lg:min-h-[520px] lg:max-h-[820px] flex flex-col justify-between overflow-visible lg:overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-12 pb-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="space-y-1">
          <h2 className="text-[clamp(1.45rem,2.3vw,2.05rem)] font-medium tracking-[-0.03em] leading-none text-[#141311]">
            Will it fit? · Dimensions
          </h2>
          <p className="text-[11.5px] uppercase tracking-[0.12em] text-[#726d64]">
            {displayDimensions} · Doorway / lift clearance &gt;= {minDoorway} mm
          </p>
        </div>
      </div>

      {/* Always visible delivery packaging, doorway fit & white-glove assembly bar */}
      <div
        data-testid="d2c-pdp-fit-card"
        className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-12 pb-4 shrink-0"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 bg-[#FAF8F5] border border-[#e6e3dd] rounded-2xl p-3.5 sm:p-4">
          <div>
            <span className="text-[10.5px] uppercase tracking-[0.1em] text-[#726d64] block">
              Delivery Packaging ({pieceCount})
            </span>
            <strong className="text-[14px] sm:text-[15px] font-semibold text-[#141311] mt-0.5 block">
              {pieceCount} {pieceCount === 1 ? 'Single Assembly' : 'Modular Sections'}
            </strong>
            <span className="text-[12px] text-[#4b4842] mt-0.5 block">
              {pieceSummary ?? 'Packed with protective corner edge guards.'}
            </span>
          </div>
          <div>
            <span className="text-[10.5px] uppercase tracking-[0.1em] text-[#726d64] block">
              Doorway &amp; Elevator Check
            </span>
            <strong className="text-[14px] sm:text-[15px] font-semibold text-[#141311] mt-0.5 block">
              Min {minDoorway} mm ({Math.round(minDoorway / 25.4)} in)
            </strong>
            <span className="text-[12px] text-[#4b4842] mt-0.5 block">
              Diagonal entry clears standard 760 mm apartment doorways cleanly.
            </span>
          </div>
          <div>
            <span className="text-[10.5px] uppercase tracking-[0.1em] text-[#726d64] block">
              In-Home Assembly
            </span>
            <strong className="text-[14px] sm:text-[15px] font-semibold text-[#27AE60] mt-0.5 block">
              Fitted by D&apos;furn Crew
            </strong>
            <span className="text-[12px] text-[#4b4842] mt-0.5 block">
              Includes steel alligator-clip locks and floor-safe nylon glides.
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-[250px] grid grid-cols-1 md:grid-cols-2 bg-[#f5f3ee] border-y border-[#e6e3dd] divide-y md:divide-y-0 md:divide-x divide-[#e6e3dd]">
        {/* Left panel: Breadth / Front Orthographic View */}
        <div className="py-5 sm:py-6 px-6 sm:px-10 flex items-center justify-center">
          <svg
            viewBox="0 0 240 190"
            className="w-full max-w-[260px] lg:max-h-[290px] h-auto"
            role="img"
            aria-label={`Front breadth schematic: ${dims.breadthMm} mm (${dims.breadthIn} inches)`}
          >
            <FrontElevationDrawing archetype={archetype} />
            <DimensionBracket
              x1={66}
              x2={174}
              y={144}
              primaryMm={dims.breadthMm}
              secondaryIn={dims.breadthIn}
              captionPosition="below"
            />
          </svg>
        </div>

        {/* Right panel: Overall Length & Height Profile View */}
        <div className="py-5 sm:py-6 px-6 sm:px-10 flex items-center justify-center">
          <svg
            viewBox="0 0 360 190"
            className="w-full max-w-[390px] lg:max-h-[290px] h-auto"
            role="img"
            aria-label={`Side profile schematic: length ${dims.lengthMm} mm (${dims.lengthIn} inches), height ${dims.heightMm} mm (${dims.heightIn} inches)`}
          >
            <DimensionBracket
              x1={38}
              x2={322}
              y={32}
              primaryMm={dims.lengthMm}
              secondaryIn={dims.lengthIn}
              captionPosition="above"
            />
            <g transform="translate(0, 12)">
              <SideElevationDrawing archetype={archetype} />
            </g>
            <DimensionBracket
              x1={92}
              x2={268}
              y={150}
              primaryMm={dims.heightMm}
              secondaryIn={dims.heightIn}
              captionPosition="below"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
