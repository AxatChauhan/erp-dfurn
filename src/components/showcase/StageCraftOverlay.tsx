'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { resolveCalloutDirection } from './d2cMotionUtils';
import { useMediaMatches } from './usePhoneLayout';
import './StageCraftOverlay.css';

export interface JoineryCallout {
  id: string;
  /** Short category/part title rendered in brand orange (#ff7700). */
  part: string;
  /** Concise verified craft, rigidity, or price detail inside the frosted glass card. */
  detail: string;
  /** Normalized horizontal coordinate (0..1) inside the natural image frame. */
  x: number;
  /** Normalized vertical coordinate (0..1) inside the natural image frame. */
  y: number;
  /** Preferred horizontal elbow direction before auto-clamping. */
  dx?: -1 | 1;
  /** Preferred vertical elbow direction before auto-clamping. */
  dy?: -1 | 1;
  /** Optional product reference for clickable section callouts (Shop the Look / Hero). */
  productId?: string;
  /** Optional direct navigation href rendered inside the active glass pop-up card. */
  href?: string;
  /** Optional button label rendered inside the active glass pop-up card. */
  actionLabel?: string;
  /** Optional interactive color/fabric swatches rendered directly inside the popup card. */
  swatches?: { name: string; hex: string }[];
  /** Selected swatch index for interactive popup swatches. */
  selectedSwatchIndex?: number;
  /** Callback when a swatch is clicked inside the overlay popup card. */
  onSelectSwatch?: (index: number) => void;
}

export interface StageCraftOverlayProps {
  title: string;
  callouts: JoineryCallout[];
  /** Optional aligned transparent architectural sketch path (/photos/sketches/<slug>.webp). */
  sketchSrc?: string | null;
  /** Natural image aspect ratio (width / height) for pixel-locked contain/cover alignment. */
  imageAspect?: number;
  /** Studio cutout scale (--ps) so pinpoint coordinates stay locked across sizes. */
  scale?: number;
  /** Horizontal flip for L-shape mirroring. */
  flip?: boolean;
  /** 'contain' (transparent cutouts) or 'cover' (full-bleed hero/macro/scene banners). */
  layout?: 'contain' | 'cover';
  /** Keep pinpoints toggled on by default (e.g. when a section showcases callouts upfront). */
  defaultInspect?: boolean;
  /** Show every active card simultaneously (e.g. "Show All Product Links"). */
  showAllCards?: boolean;
  /** Optional controlled active callout id. */
  activeCalloutId?: string | null;
  /** Callback when a callout pinpoint is activated or cleared. */
  onActiveChange?: (callout: JoineryCallout | null) => void;
  /** Callback when user clicks the action inside an interactive callout pop-up. */
  onCalloutAction?: (callout: JoineryCallout, triggerEl?: HTMLElement | null) => void;
  /** Optional custom labels for the bottom-left inspect toggle pill. */
  inspectLabel?: string;
  hideLabel?: string;
  /** Hide the bottom-left HUD pill (e.g. when pins are always shown). */
  hideHud?: boolean;
  /** Custom class overrides for HUD positioning. */
  hudClassName?: string;
  /** Responsive class overrides on .sco-root (e.g. max-sm:[--ox:0.68] for mobile focal point). */
  rootClassName?: string;
}

/**
 * Computes displayed percentage coordinates inside the image plane (mirroring L-shape flip
 * and matching scale about FLOOR_Y = 0.88 for contain stages).
 */
export function projectAnchor(
  c: Pick<JoineryCallout, 'x' | 'y'>,
  scale: number,
  flip: boolean,
  layout: 'contain' | 'cover' = 'contain'
): { px: number; py: number } {
  const rawX = flip ? 1 - c.x : c.x;
  if (layout === 'cover') {
    return {
      px: Math.max(0.04, Math.min(0.96, rawX)),
      py: Math.max(0.04, Math.min(0.96, c.y)),
    };
  }
  const px = 0.5 + (rawX - 0.5) * scale;
  const py = 0.88 + (c.y - 0.88) * scale;
  return {
    px: Math.max(0.06, Math.min(0.94, px)),
    py: Math.max(0.08, Math.min(0.92, py)),
  };
}

/**
 * Interactive Joinery & Craft Hairline Callout Overlay (ported from dfurn-d2c StageCraftOverlay):
 * Locks .sco-plane to the exact natural image rectangle (contain OR cover + object-position),
 * reveals pulsing #ff7700 pinpoints, SVG hairline elbow connectors, continuous nearest-part
 * pointer tracking, frosted Apple-glass Info Pop-Ups, and optional Drafting wipe slider.
 */
export function StageCraftOverlay({
  title,
  callouts,
  sketchSrc,
  imageAspect,
  scale = 1,
  flip = false,
  layout = 'contain',
  defaultInspect = false,
  showAllCards = false,
  activeCalloutId,
  onActiveChange,
  onCalloutAction,
  inspectLabel = 'Inspect craft',
  hideLabel = 'Hide callouts',
  hideHud = false,
  hudClassName = '',
  rootClassName = '',
}: StageCraftOverlayProps) {
  const planeRef = useRef<HTMLDivElement | null>(null);
  const isTouchLike = useMediaMatches('(hover: none), (pointer: coarse)', false);
  const [inspectOn, setInspectOn] = useState(false);
  const [stageHover, setStageHover] = useState(false);
  const [internalActiveId, setInternalActiveId] = useState<string | null>(null);
  const [draftOn, setDraftOn] = useState(false);
  const [wipe, setWipe] = useState(0.46);

  const visible = inspectOn || stageHover || showAllCards || (hideHud && isTouchLike);
  const activeId = activeCalloutId ?? internalActiveId;
  const effectiveActive = visible ? (activeId ?? callouts[0]?.id ?? null) : null;
  const resolvedAspect = imageAspect ?? (layout === 'cover' ? 1.7778 : 1.6);
  void defaultInspect;

  const setSelected = (callout: JoineryCallout) => {
    setInternalActiveId(callout.id);
    onActiveChange?.(callout);
  };

  const updatePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const planeEl = planeRef.current ?? e.currentTarget;
    const r = planeEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));

    if (draftOn && (e.pointerType === 'mouse' || e.buttons > 0)) {
      setWipe(nx);
    }

    // Keep the current popup locked while the pointer aims at a link/button inside .sco-glass
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('.sco-glass')) {
      return;
    }

    if (e.pointerType === 'mouse' && callouts.length > 0) {
      let best = callouts[0];
      let bestDist = Infinity;
      for (const c of callouts) {
        const { px, py } = projectAnchor(c, scale, flip, layout);
        const dist = (px - nx) ** 2 + (py - ny) ** 2;
        if (dist < bestDist) {
          bestDist = dist;
          best = c;
        }
      }
      setSelected(best);
    }
  };

  return (
    <div
      className={`sco-root ${rootClassName}`.trim()}
      data-visible={visible ? '' : undefined}
      data-draft={draftOn ? '' : undefined}
      data-photo={layout === 'contain' ? '' : undefined}
      data-cover={layout === 'cover' ? '' : undefined}
      style={
        {
          '--ps': scale,
          '--img-ar': resolvedAspect,
          '--wipe': `${(wipe * 100).toFixed(2)}%`,
        } as React.CSSProperties
      }
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setStageHover(true);
      }}
      onPointerMove={updatePointer}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        setStageHover(false);
        setInspectOn(false);
        if (!showAllCards) {
          setInternalActiveId(null);
          onActiveChange?.(null);
        }
      }}
      onClick={() => {
        if (isTouchLike && !showAllCards && internalActiveId) {
          setInternalActiveId(null);
          onActiveChange?.(null);
        }
      }}
    >
      <div ref={planeRef} className="sco-plane">
        {draftOn && layout === 'contain' && sketchSrc && (
          <div className="sco-draft" aria-hidden="true">
            <div className="sco-draft-grid" />
            {/* Plain img instead of next/image so aligned 1:1 WebP transform-origin stays exact */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sketchSrc}
              alt=""
              className={`sco-sketch${flip ? ' flip' : ''}`}
            />
            <span className="sco-split-line" style={{ left: `${(wipe * 100).toFixed(2)}%` }}>
              <span className="sco-split-tag">Drafting → Cutout</span>
            </span>
          </div>
        )}

        <div className="sco-pins" aria-label={`Inspect ${title}`}>
          {callouts.map((c) => {
            const { px, py } = projectAnchor(c, scale, flip, layout);
            const isNodeActive = showAllCards || effectiveActive === c.id;
            const { sideLeft, dropDown } = resolveCalloutDirection(px, py, c.dx, c.dy);
            const dirX = sideLeft ? -1 : 1;
            const dirY = dropDown ? 1 : -1;

            return (
              <div
                key={c.id}
                data-testid={`sco-node-${c.id}`}
                className={`sco-node${isNodeActive ? ' active' : ''}`}
                data-x={sideLeft ? 'left' : 'right'}
                data-y={dropDown ? 'down' : 'up'}
                style={{ left: `${(px * 100).toFixed(2)}%`, top: `${(py * 100).toFixed(2)}%` }}
              >
                <button
                  type="button"
                  className="sco-dot-btn"
                  aria-label={`${c.part}: ${c.detail}`}
                  aria-pressed={isNodeActive}
                  onMouseEnter={() => {
                    setStageHover(true);
                    setSelected(c);
                  }}
                  onFocus={() => {
                    if (!isTouchLike) setStageHover(true);
                    setSelected(c);
                  }}
                  onBlur={() => {
                    if (!isTouchLike) setStageHover(false);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isTouchLike) {
                      setInspectOn(true);
                    } else {
                      setStageHover(true);
                    }
                    setSelected(c);
                  }}
                >
                  <span className="sco-pulse" aria-hidden="true" />
                  <span className="sco-dot" aria-hidden="true" />
                </button>

                <svg className="sco-line" viewBox="-44 -36 88 72" aria-hidden="true">
                  <path
                    d={`M 0 0 L ${dirX * 18} ${dirY * 24} L ${dirX * 41} ${dirY * 24}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <circle cx={dirX * 41} cy={dirY * 24} r="2.1" fill="var(--c-orange)" />
                </svg>

                <div
                  className="sco-glass"
                  data-interactive={
                    c.href || (onCalloutAction && c.actionLabel) || (c.swatches && c.swatches.length > 0)
                      ? 'true'
                      : undefined
                  }
                  role="status"
                >
                  <span className="sco-part">{c.part}</span>
                  <span className="sco-detail">{c.detail}</span>
                  {c.swatches && c.swatches.length > 0 && c.onSelectSwatch ? (
                    <div
                      className="sco-swatch-row"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="sco-swatch-dots">
                        {c.swatches.slice(0, 6).map((sw, idx) => {
                          const isSelected = idx === (c.selectedSwatchIndex ?? 0);
                          return (
                            <button
                              key={sw.name}
                              type="button"
                              data-df-compact="true"
                              title={sw.name}
                              aria-label={`Change ${c.part} color to ${sw.name}`}
                              aria-pressed={isSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                c.onSelectSwatch?.(idx);
                              }}
                              className={`sco-swatch-btn${isSelected ? ' selected' : ''}`}
                            >
                              <span
                                className="sco-swatch-dot"
                                style={{ backgroundColor: sw.hex }}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <span className="sco-swatch-label">
                        {c.swatches[c.selectedSwatchIndex ?? 0]?.name}
                      </span>
                    </div>
                  ) : null}
                  {c.href && c.actionLabel ? (
                    <Link
                      href={c.href}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onCalloutAction && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
                          e.preventDefault();
                          onCalloutAction(c, e.currentTarget);
                        }
                      }}
                      className="sco-action-btn"
                    >
                      {c.actionLabel} →
                    </Link>
                  ) : onCalloutAction && c.actionLabel ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCalloutAction(c, e.currentTarget);
                      }}
                      className="sco-action-btn"
                    >
                      {c.actionLabel} →
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!hideHud && (
        <div className={`sco-hud ${hudClassName}`.trim()}>
          <button
            type="button"
            className="sco-pill"
            aria-pressed={inspectOn}
            onClick={(e) => {
              e.stopPropagation();
              const next = !inspectOn;
              setInspectOn(next);
              if (next && !activeId && callouts[0]) {
                setSelected(callouts[0]);
              } else if (!next && !showAllCards) {
                setInternalActiveId(null);
                onActiveChange?.(null);
              }
            }}
          >
            <span className="sco-pill-dot" aria-hidden="true" />
            {inspectOn ? hideLabel : inspectLabel}
          </button>

          {layout === 'contain' && sketchSrc && (
            <button
              type="button"
              className="sco-pill"
              aria-pressed={draftOn}
              onClick={() => setDraftOn((v) => !v)}
            >
              {draftOn ? 'Exit draft wipe' : 'Drafting wipe'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export interface StageCraftMobileCardProps {
  callout: JoineryCallout | null;
  onAction?: (callout: JoineryCallout, triggerEl?: HTMLElement | null) => void;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Mobile (< 640px) companion readout card rendered cleanly below interactive stages
 * so tapped hotspot details, swatches, and links never overflow tiny stage frames.
 */
export function StageCraftMobileCard({
  callout,
  onAction,
  onDismiss,
  className = '',
}: StageCraftMobileCardProps) {
  if (!callout) return null;

  return (
    <div
      role="status"
      data-testid="sco-mobile-card"
      className={`sm:hidden rounded-xl border border-[#e6e3dd] bg-white/95 backdrop-blur-md p-3.5 shadow-[0_8px_24px_rgba(20,19,17,0.08)] space-y-2.5 ${className}`.trim()}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#FF7700]">
            {callout.part}
          </p>
          <p className="text-[13px] text-[#141311] leading-snug">{callout.detail}</p>
        </div>

        {onDismiss ? (
          <button
            type="button"
            data-df-compact="true"
            aria-label="Close craft detail"
            onClick={onDismiss}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#726d64] hover:bg-black/5 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {callout.swatches && callout.swatches.length > 0 && callout.onSelectSwatch ? (
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#efece6]">
          <div className="flex items-center gap-1.5 flex-wrap">
            {callout.swatches.slice(0, 6).map((sw, idx) => {
              const selected = idx === (callout.selectedSwatchIndex ?? 0);
              return (
                <button
                  key={sw.name}
                  type="button"
                  data-df-compact="true"
                  aria-label={`Change ${callout.part} color to ${sw.name}`}
                  aria-pressed={selected}
                  onClick={() => callout.onSelectSwatch?.(idx)}
                  className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-full border border-black/15 ${
                      selected ? 'ring-2 ring-offset-2 ring-[#FF7700]' : ''
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-[#726d64] truncate">
            {callout.swatches[callout.selectedSwatchIndex ?? 0]?.name}
          </span>
        </div>
      ) : null}

      {callout.href && callout.actionLabel ? (
        <Link
          href={callout.href}
          onClick={(e) => {
            if (onAction && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
              e.preventDefault();
              onAction(callout, e.currentTarget);
            }
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#FF7700]"
        >
          <span>{callout.actionLabel}</span>
          <span aria-hidden="true">→</span>
        </Link>
      ) : onAction && callout.actionLabel ? (
        <button
          type="button"
          onClick={(e) => onAction(callout, e.currentTarget)}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#FF7700] cursor-pointer"
        >
          <span>{callout.actionLabel}</span>
          <span aria-hidden="true">→</span>
        </button>
      ) : null}
    </div>
  );
}
