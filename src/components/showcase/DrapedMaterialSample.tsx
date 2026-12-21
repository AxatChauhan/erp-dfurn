'use client';

import React from 'react';
import Image from 'next/image';

export type MaterialSurfaceFamily =
  | 'Boucle'
  | 'Outdoor Acrylic'
  | 'Star Rope'
  | 'Flat Wicker'
  | 'Solid Timber';

export interface DrapedMaterialSampleProps {
  hex: string;
  family?: MaterialSurfaceFamily | string;
  name?: string;
  variant?: 'stage' | 'tile' | 'thumb' | 'chip';
  className?: string;
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Renders an actual draped, undulating wavy studio material sample with
 * tactile weave grain, crest highlights, and realistic cast fold shadows.
 */
export function DrapedMaterialSample({
  hex,
  family = 'Boucle',
  name,
  variant = 'tile',
  className = '',
}: DrapedMaterialSampleProps) {
  const isRopeOrWicker =
    family === 'Star Rope' ||
    family === 'Flat Wicker' ||
    /rope|wicker|cord|braid/i.test(family);
  const baseSrc = isRopeOrWicker
    ? '/showcase/d2c/materials/draped-rope-base.jpg'
    : '/showcase/d2c/materials/draped-fabric-base.jpg';

  const luminance = getRelativeLuminance(hex);
  const isVeryDark = luminance < 0.18;
  const isLight = luminance > 0.72;

  const baseFilter = isVeryDark
    ? 'grayscale(1) brightness(1.16) contrast(1.28)'
    : isLight
      ? 'grayscale(0.75) brightness(1.04) contrast(1.12)'
      : 'grayscale(1) brightness(1.08) contrast(1.18)';

  const imageZoom =
    variant === 'stage'
      ? 'scale-105'
      : variant === 'thumb'
        ? 'scale-110'
        : variant === 'chip'
          ? 'scale-150'
          : 'scale-125';

  return (
    <span
      className={`relative block w-full h-full overflow-hidden select-none bg-[#eae7e1] ${className}`}
      data-testid={variant === 'stage' ? 'd2c-draped-fabric-stage' : undefined}
    >
      {/* Studio neutral high-res wavy fabric / rope photograph */}
      <Image
        src={baseSrc}
        alt={name ? `${name} wavy material sample` : 'Material sample'}
        fill
        sizes={
          variant === 'stage'
            ? '(min-width: 1024px) 42vw, 100vw'
            : variant === 'thumb'
              ? '96px'
              : '72px'
        }
        className={`object-cover transition-transform duration-500 ${imageZoom}`}
        style={{ filter: baseFilter }}
      />

      {/* Physically calibrated color tint locked to fold luminance */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-colors duration-300"
        style={{
          backgroundColor: hex,
          mixBlendMode: isVeryDark ? 'multiply' : 'multiply',
          opacity: isVeryDark ? 0.88 : isLight ? 0.72 : 0.9,
        }}
      />

      {/* Specular wave crests & curved cast shadow relief */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            variant === 'stage'
              ? 'linear-gradient(128deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 24%, rgba(20,19,17,0.24) 41%, rgba(255,255,255,0.18) 57%, rgba(20,19,17,0.26) 74%, rgba(255,255,255,0.14) 92%)'
              : 'linear-gradient(132deg, rgba(255,255,255,0.24) 0%, rgba(20,19,17,0.2) 48%, rgba(255,255,255,0.16) 72%, rgba(20,19,17,0.22) 100%)',
          mixBlendMode: 'soft-light',
        }}
      />

      {/* Edge vignette shadow for tangible sample card depth */}
      {variant !== 'chip' ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-10px_24px_rgba(20,19,17,0.14)]"
        />
      ) : null}
    </span>
  );
}
