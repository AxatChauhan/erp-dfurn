'use client';

import React, { useState } from 'react';
import './StageCraftOverlay.css';

export interface JoineryCallout {
  id: string;
  /** Short category/part title rendered in brand orange (#ff7700). */
  part: string;
  /** Concise verified craft, rigidity, or price detail inside the frosted glass card. */
  detail: string;
  /** Normalized horizontal coordinate (0..1) inside the target plane. */
  x: number;
  /** Normalized vertical coordinate (0..1) inside the target plane. */
  y: number;
  /** Preferred horizontal elbow direction before auto-clamping. */
  dx?: -1 | 1;
  /** Preferred vertical elbow direction before auto-clamping. */
  dy?: -1 | 1;
  /** Optional product reference for clickable section callouts (Shop the Look / Hero). */
  productId?: string;
  /** Optional button label rendered inside the active glass pop-up card. */
  actionLabel?: string;
}

export interface StageCraftOverlayProps {
  title: string;
  callouts: JoineryCallout[];
  /** Optional aligned transparent architectural sketch path (/photos/sketches/<slug>.webp). */
  sketchSrc?: string | null;
  /** Studio cutout scale (--ps) so pinpoint coordinates stay locked across sizes. */
  scale?: number;
  /** Horizontal flip for L-shape mirroring. */
  flip?: boolean;
  /** 'contain' (16:10 transparent cutouts) or 'cover' (full-bleed hero/macro/scene banners). */
  layout?: 'contain' | 'cover';
  /** Keep pinpoints toggled on by default (e.g. when a section showcases callouts upfront). */
  defaultInspect?: boolean;
  /** Show every active card simultaneously (e.g. "Show All Product Links"). */
  showAllCards?: boolean;
  /** Optional controlled active callout id (for synced carousels / thumbs). */
  activeCalloutId?: string | null;
  /** Callback when a callout pinpoint is activated. */
  onActiveChange?: (callout: JoineryCallout) => void;
  /** Callback when user clicks the action inside an interactive callout pop-up. */
  onCalloutAction?: (callout: JoineryCallout) => void;
  /** Custom class overrides for HUD positioning (e.g. Hero avoids covering CTAs). */
  hudClassName?: string;
}

/**
 * Computes displayed percentage coordinates inside the 16:10 studio frame (mirroring L-shape flip
 * and matching scale about FLOOR_Y = 0.88).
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
      px: Math.max(0.08, Math.min(0.92, rawX)),
      py: Math.max(0.12, Math.min(0.88, c.y)),
    };
  }
  const px = 0.5 + (rawX - 0.5) * scale;
  const py = 0.88 + (c.y - 0.88) * scale;
  return {
    px: Math.max(0.08, Math.min(0.92, px)),
    py: Math.max(0.10, Math.min(0.90, py)),
  };
}

/**
 * Interactive Joinery & Craft Hairline Callout Overlay (ported from dfurn-d2c StageCraftOverlay):
 * Silent at rest (or opt-in defaultInspect); reveals pulsing #ff7700 pinpoints, SVG hairline
 * elbow connectors, continuous nearest-part pointer tracking, frosted Apple-glass Info Pop-Ups,
 * and optional Drafting Line -> Cutout Wipe slider.
 */
export function StageCraftOverlay({
  title,
  callouts,
  sketchSrc,
  scale = 1,
  flip = false,
  layout = 'contain',
  defaultInspect = false,
  showAllCards = false,
  activeCalloutId,
  onActiveChange,
  onCalloutAction,
  hudClassName = '',
}: StageCraftOverlayProps) {
  const [inspectOn, setInspectOn] = useState(defaultInspect);
  const [stageHover, setStageHover] = useState(false);
  const [internalActiveId, setInternalActiveId] = useState<string | null>(
    defaultInspect ? (callouts[0]?.id ?? null) : null
  );
  const [draftOn, setDraftOn] = useState(false);
  const [wipe, setWipe] = useState(0.46);

  const visible = inspectOn || stageHover || showAllCards;
  const activeId = activeCalloutId ?? internalActiveId;
  const effectiveActive = visible ? (activeId ?? callouts[0]?.id ?? null) : null;

  const setSelected = (callout: JoineryCallout) => {
    setInternalActiveId(callout.id);
    onActiveChange?.(callout);
  };

  const updatePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));

    if (draftOn && (e.pointerType === 'mouse' || e.buttons > 0)) {
      setWipe(nx);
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
      className="sco-root"
      data-visible={visible ? '' : undefined}
      data-draft={draftOn ? '' : undefined}
      data-photo={layout === 'contain' ? '' : undefined}
      data-cover={layout === 'cover' ? '' : undefined}
      style={{ '--ps': scale, '--wipe': `${(wipe * 100).toFixed(2)}%` } as React.CSSProperties}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setStageHover(true);
      }}
      onPointerMove={updatePointer}
      onPointerLeave={() => {
        setStageHover(false);
        if (!inspectOn && !showAllCards) setInternalActiveId(null);
      }}
    >
      <div className="sco-plane">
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
            const sideLeft = px > 0.52 || (c.dx === -1 && px > 0.32);
            const dropDown = py < 0.36 || (c.dy === 1 && py < 0.65);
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
                    setInspectOn(true);
                    setSelected(c);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setInspectOn(true);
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
                  data-interactive={onCalloutAction && c.actionLabel ? 'true' : undefined}
                  role="status"
                >
                  <span className="sco-part">{c.part}</span>
                  <span className="sco-detail">{c.detail}</span>
                  {onCalloutAction && c.actionLabel && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCalloutAction(c);
                      }}
                      className="sco-action-btn"
                    >
                      {c.actionLabel} →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={`sco-hud ${hudClassName}`.trim()}>
        <button
          type="button"
          className="sco-pill"
          aria-pressed={inspectOn}
          onClick={() => {
            const next = !inspectOn;
            setInspectOn(next);
            if (next && !activeId && callouts[0]) {
              setSelected(callouts[0]);
            }
          }}
        >
          <span className="sco-pill-dot" aria-hidden="true" />
          {inspectOn ? 'Hide callouts' : 'Inspect craft'}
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
    </div>
  );
}
