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
}

/**
 * Renders a product photograph with smooth optical crossfades on variant switches,
 * proportional scale transitions for size changes, and SVG luminance-masked weave tinting.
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
  );
}
