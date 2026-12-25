'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import type { ResolvedShowcaseSet } from './showcaseSets';

interface SetPixelBuffers {
  width: number;
  height: number;
  baseRgba: Uint8ClampedArray;
  baseLuma: Float32Array;
  pieceMasks: Float32Array[];
  pieceMedLuma: number[];
}

const bufferCache = new Map<string, SetPixelBuffers>();

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) / 255,
      parseInt(clean[1] + clean[1], 16) / 255,
      parseInt(clean[2] + clean[2], 16) / 255,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [0.5, 0.5, 0.5];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function loadCorsImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 + 1e-6)));
  return t * t * (3 - 2 * t);
}

async function buildSetPixelBuffers(set: ResolvedShowcaseSet): Promise<SetPixelBuffers> {
  const cached = bufferCache.get(set.slug);
  if (cached) return cached;

  const pieceCount = Math.min(3, set.resolvedPieces.length);
  const [heroImg, maskImg] = await Promise.all([
    loadCorsImage(set.heroImage),
    loadCorsImage(set.segmentsImage || set.productsLayerImage),
  ]);

  const width = heroImg.naturalWidth || 1344;
  const height = heroImg.naturalHeight || 756;
  const totalPixels = width * height;

  const heroCanvas = document.createElement('canvas');
  heroCanvas.width = width;
  heroCanvas.height = height;
  const heroCtx = heroCanvas.getContext('2d', { willReadFrequently: true });
  if (!heroCtx) throw new Error('2D context unavailable');
  heroCtx.drawImage(heroImg, 0, 0, width, height);
  const baseRgba = heroCtx.getImageData(0, 0, width, height).data;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!maskCtx) throw new Error('2D context unavailable');
  maskCtx.drawImage(maskImg, 0, 0, width, height);
  const maskData = maskCtx.getImageData(0, 0, width, height).data;

  const baseLuma = new Float32Array(totalPixels);
  const pieceMasks = Array.from({ length: pieceCount }, () => new Float32Array(totalPixels));
  const useRgbSegments = Boolean(set.segmentsImage);
  const hotspots = set.resolvedPieces.slice(0, pieceCount).map((p) => ({
    x: p.hotspot.x * width,
    y: p.hotspot.y * height,
  }));

  const lumaBuckets: number[][] = Array.from({ length: pieceCount }, () => []);

  for (let i = 0; i < totalPixels; i += 1) {
    const o = i * 4;
    const r = baseRgba[o] / 255;
    const g = baseRgba[o + 1] / 255;
    const b = baseRgba[o + 2] / 255;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    baseLuma[i] = luma;

    if (useRgbSegments) {
      for (let p = 0; p < pieceCount; p += 1) {
        const w = maskData[o + p] / 255;
        pieceMasks[p][i] = w;
        if (w > 0.2 && ((i & 7) === 0)) {
          lumaBuckets[p].push(luma);
        }
      }
    } else {
      const a = maskData[o + 3] / 255;
      if (a <= 0.05 || pieceCount === 0) continue;

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      const keepSurface =
        smoothstep(0.14, 0.28, luma) * (1 - smoothstep(0.84, 0.96, luma) * (1 - smoothstep(0.03, 0.09, chroma)));
      const weight = a * keepSurface;
      if (weight <= 0.05) continue;

      const py = Math.floor(i / width);
      const px = i - py * width;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let p = 0; p < pieceCount; p += 1) {
        const dx = px - hotspots[p].x;
        const dy = (py - hotspots[p].y) * 1.15;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          bestIdx = p;
        }
      }
      pieceMasks[bestIdx][i] = weight;
      if (weight > 0.2 && ((i & 7) === 0)) {
        lumaBuckets[bestIdx].push(luma);
      }
    }
  }

  const pieceMedLuma = lumaBuckets.map((bucket) => {
    if (bucket.length === 0) return 0.45;
    bucket.sort((a, b) => a - b);
    const med = bucket[Math.floor(bucket.length * 0.54)] ?? 0.45;
    return Math.max(0.12, med);
  });

  const result: SetPixelBuffers = {
    width,
    height,
    baseRgba,
    baseLuma,
    pieceMasks,
    pieceMedLuma,
  };
  bufferCache.set(set.slug, result);
  return result;
}

export interface LiveSetStageProps {
  set: ResolvedShowcaseSet;
  swatchMap: Record<string, number>;
  priority?: boolean;
}

/**
 * Displays per-piece finish combinations inside the set photograph:
 * - When genuine aligned catalog product PNG layers exist (pieceVariantLayers),
 *   swapping a swatch literally stacks the true catalog product cutout in the
 *   empty room plate (real cushion fabrics, real weaves, real wood grains).
 * - Otherwise composites luminance-calibrated finish shifts onto the segmented
 *   piece masks.
 */
export function LiveSetStage({ set, swatchMap, priority = true }: LiveSetStageProps) {
  const variantStack = set.pieceVariantLayers;
  const pieceSelections = useMemo(
    () =>
      set.resolvedPieces.slice(0, 3).map((piece, idx) => {
        const chosenIdx = swatchMap[piece.productId] ?? piece.defaultSwatchIndex;
        const swatch = piece.product.swatches[chosenIdx] ?? piece.product.swatches[0];
        return {
          pieceIndex: idx,
          productId: piece.productId,
          chosenIdx,
          isDefault: chosenIdx === piece.defaultSwatchIndex,
          hex: swatch?.hex ?? '#737D61',
          swatchName: swatch?.name ?? 'Default',
        };
      }),
    [set.resolvedPieces, swatchMap]
  );

  const hasCustomSelections = pieceSelections.some((sel) => !sel.isDefault);

  if (variantStack) {
    return (
      <div
        className="relative w-full h-full"
        data-testid="live-set-recolor-stage"
        data-mode="variant-stack"
        data-active={hasCustomSelections ? 'true' : 'false'}
      >
        {/* Base intact room photograph at default studio finishes */}
        <Image
          src={set.heroImage}
          alt={set.name}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 58vw, 100vw"
          className={`object-cover transition-opacity duration-300 ease-out ${
            hasCustomSelections ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Furniture-free sunlit room background + real catalog product cutouts layered in depth order */}
        <div
          aria-hidden={!hasCustomSelections}
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ease-out ${
            hasCustomSelections ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Image
            src={variantStack.roomBgImage}
            alt=""
            fill
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="object-cover"
          />

          {variantStack.layers.map((layerDef) => {
            const sel = pieceSelections.find((s) => s.productId === layerDef.productId);
            const chosenIdx = sel?.chosenIdx ?? 0;
            const variantSrc = layerDef.variants[chosenIdx] ?? layerDef.defaultLayer;
            const overlaySrc = layerDef.overlayVariants?.[chosenIdx];

            return (
              <React.Fragment key={layerDef.productId}>
                <Image
                  src={variantSrc}
                  alt={sel ? `${layerDef.productId} · ${sel.swatchName}` : ''}
                  fill
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  className="object-cover drop-shadow-[0_8px_14px_rgba(20,19,17,0.18)]"
                />
                {overlaySrc ? (
                  <Image
                    src={overlaySrc}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="object-cover"
                  />
                ) : null}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <CanvasSegmentStage
      set={set}
      pieceSelections={pieceSelections}
      hasCustomSelections={hasCustomSelections}
      priority={priority}
    />
  );
}

function CanvasSegmentStage({
  set,
  pieceSelections,
  hasCustomSelections,
  priority,
}: {
  set: ResolvedShowcaseSet;
  pieceSelections: {
    pieceIndex: number;
    productId: string;
    isDefault: boolean;
    hex: string;
  }[];
  hasCustomSelections: boolean;
  priority: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [buffers, setBuffers] = useState<SetPixelBuffers | null>(() => bufferCache.get(set.slug) ?? null);
  const [hasPaintedCustom, setHasPaintedCustom] = useState(false);

  useEffect(() => {
    if (buffers) return;
    let cancelled = false;
    buildSetPixelBuffers(set)
      .then((res) => {
        if (!cancelled) setBuffers(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [set, buffers]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !buffers) return;

    if (!hasCustomSelections) {
      setHasPaintedCustom(false);
      return;
    }

    const { width, height, baseRgba, baseLuma, pieceMasks, pieceMedLuma } = buffers;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const out = new Uint8ClampedArray(baseRgba);
    const totalPixels = width * height;

    for (const sel of pieceSelections) {
      if (sel.isDefault) continue;
      const mask = pieceMasks[sel.pieceIndex];
      if (!mask) continue;

      const medSrc = pieceMedLuma[sel.pieceIndex] || 0.45;
      const [tr, tg, tb] = parseHexRgb(sel.hex);
      const tgtLuma = Math.max(0.06, 0.299 * tr + 0.587 * tg + 0.114 * tb);
      const cr = tr / tgtLuma;
      const cg = tg / tgtLuma;
      const cb = tb / tgtLuma;
      const midOut = Math.max(0.09, Math.min(0.88, 0.18 * medSrc + 0.82 * tgtLuma));
      const gamma = tgtLuma > 0.55 ? 0.82 : tgtLuma < 0.28 ? 1.06 : 0.96;

      for (let i = 0; i < totalPixels; i += 1) {
        const w = mask[i];
        if (w <= 0.015) continue;

        const o = i * 4;
        const rel = Math.max(0.05, Math.min(2.2, baseLuma[i] / medSrc));
        const shadedLuma = Math.min(0.98, midOut * Math.pow(rel, gamma));
        const hi = Math.max(0, Math.min(0.25, (rel - 1.28) * 0.25));

        const rc = Math.min(1, shadedLuma * cr);
        const gc = Math.min(1, shadedLuma * cg);
        const bc = Math.min(1, shadedLuma * cb);

        const finalR = (rc * (1 - hi) + Math.min(1, rc * 1.05) * hi) * 255;
        const finalG = (gc * (1 - hi) + Math.min(1, gc * 1.05) * hi) * 255;
        const finalB = (bc * (1 - hi) + Math.min(1, bc * 1.05) * hi) * 255;

        const inv = 1 - w;
        out[o] = out[o] * inv + finalR * w;
        out[o + 1] = out[o + 1] * inv + finalG * w;
        out[o + 2] = out[o + 2] * inv + finalB * w;
      }
    }

    ctx.putImageData(new ImageData(out, width, height), 0, 0);
    setHasPaintedCustom(true);
  }, [buffers, pieceSelections, hasCustomSelections]);

  return (
    <div
      className="relative w-full h-full"
      data-testid="live-set-recolor-stage"
      data-mode="canvas-segment"
      data-active={hasCustomSelections && hasPaintedCustom ? 'true' : 'false'}
    >
      <Image
        src={set.heroImage}
        alt={set.name}
        fill
        priority={priority}
        sizes="(min-width: 1024px) 58vw, 100vw"
        className="object-cover"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="live-set-recolor-canvas"
        data-active={hasCustomSelections && hasPaintedCustom ? 'true' : 'false'}
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-out ${
          hasCustomSelections && hasPaintedCustom ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
