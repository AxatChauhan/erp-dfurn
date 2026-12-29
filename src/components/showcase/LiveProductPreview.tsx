'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { CrossfadeProductImage } from './ShowcaseMicroUI';

export interface LiveProductPreviewProps {
  src: string;
  alt: string;
  tintHex?: string;
  applyLiveTint?: boolean;
  isCalico?: boolean;
  mirrorImage?: boolean;
  sizeScale?: number;
  transitionKey?: string;
  sizes?: string;
  className?: string;
  onAspectMeasured?: (aspect: number) => void;
  /** Optional live customization badges rendered inside preview for instant visual feedback. */
  dimensionsText?: string;
  frameLabel?: string;
  frameHex?: string;
  cushionLabel?: string;
  showLiveSpecs?: boolean;
}

/**
 * Renders a product photograph with smooth optical crossfades on variant switches,
 * proportional scale transitions for size changes, SVG luminance-masked weave tinting,
 * and optional live specification pills (frame finish, cushion feel, L × B × H size).
 */
export function LiveProductPreview({
  src,
  alt,
  tintHex = '#d9d2c3',
  applyLiveTint = false,
  isCalico = false,
  mirrorImage = false,
  sizeScale = 1,
  transitionKey,
  sizes = '(min-width: 1024px) 40vw, 100vw',
  className = 'object-contain',
  onAspectMeasured,
  dimensionsText,
  frameLabel,
  frameHex,
  cushionLabel,
  showLiveSpecs = false,
}: LiveProductPreviewProps) {
  const reactId = useId();
  const filterId = `df-live-tint-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isCutout =
    src.toLowerCase().endsWith('.png') || src.includes('/showcase/variants/');

  const [switching, setSwitching] = useState(false);
  const lastKeyRef = useRef<string | undefined>(transitionKey);

  useEffect(() => {
    if (transitionKey === undefined || transitionKey === lastKeyRef.current) return;
    lastKeyRef.current = transitionKey;
    const raf = window.requestAnimationFrame(() => setSwitching(true));
    const timer = window.setTimeout(() => setSwitching(false), 260);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [transitionKey]);

  const scaleX = mirrorImage ? -sizeScale : sizeScale;

  return (
    <div className="relative w-full h-full">
      <div
        className="relative w-full h-full transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{
          transform: `scale(${scaleX.toFixed(3)}, ${sizeScale.toFixed(3)})`,
          opacity: switching ? 0.84 : 1,
        }}
      >
      {applyLiveTint ? (
        <svg
          aria-hidden="true"
          className="absolute w-0 h-0 pointer-events-none overflow-hidden"
          width="0"
          height="0"
        >
          <defs>
            <filter
              id={filterId}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              {/* Desaturate source weave so base hue never muddies target dye */}
              <feColorMatrix type="saturate" values="0.1" result="desat" />

              {/* Softly lift shadow midtones so rich/bright fabrics stay readable */}
              <feComponentTransfer in="desat" result="lifted">
                <feFuncR type="gamma" amplitude="1.05" exponent="0.62" offset="0" />
                <feFuncG type="gamma" amplitude="1.05" exponent="0.62" offset="0" />
                <feFuncB type="gamma" amplitude="1.05" exponent="0.62" offset="0" />
              </feComponentTransfer>

              {/* Build smooth silhouette mask excluding pure #ffffff backdrop AND transparent object-contain margins */}
              <feColorMatrix
                in="desat"
                type="matrix"
                values="
                  0 0 0 0 0
                  0 0 0 0 0
                  0 0 0 0 0
                  -9 -9 -9 26.1 0
                "
                result="subjectMask"
              />

              <feFlood floodColor={tintHex} floodOpacity="1" result="dyeFlood" />
              <feBlend in="lifted" in2="dyeFlood" mode="multiply" result="dyedSurface" />
              <feComposite
                in="dyedSurface"
                in2="subjectMask"
                operator="in"
                result="maskedDyed"
              />

              <feMerge>
                <feMergeNode in="SourceGraphic" />
                <feMergeNode in="maskedDyed" />
              </feMerge>
            </filter>
          </defs>
        </svg>
      ) : null}

      <div
        className="relative w-full h-full transition-[filter] duration-300 ease-out"
        style={applyLiveTint ? { filter: `url(#${filterId})` } : undefined}
      >
        <CrossfadeProductImage
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          onAspectMeasured={onAspectMeasured}
          className={`${className} ${isCutout ? 'df-ph-multiply' : ''}`}
        />
      </div>

      {isCalico ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 mix-blend-multiply"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(20,19,17,0.08) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgba(20,19,17,0.06) 0 1px, transparent 1px 6px)',
          }}
        />
      ) : null}
      </div>

      {showLiveSpecs && (dimensionsText || frameLabel || cushionLabel) ? (
        <div
          data-testid="d2c-live-spec-overlay"
          className="pointer-events-none absolute left-2 right-2 bottom-2 z-10 flex flex-wrap items-center gap-1.5"
        >
          {frameLabel ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-sm border border-[#e6e3dd] text-[10.5px] font-medium text-[#141311] shadow-2xs">
              {frameHex ? (
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: frameHex }}
                />
              ) : null}
              <span>{frameLabel}</span>
            </span>
          ) : null}
          {cushionLabel ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-sm border border-[#e6e3dd] text-[10.5px] font-medium text-[#141311] shadow-2xs">
              {cushionLabel}
            </span>
          ) : null}
          {dimensionsText ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-sm border border-[#e6e3dd] text-[10.5px] font-mono text-[#4b4842] tabular-nums shadow-2xs">
              {dimensionsText}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
