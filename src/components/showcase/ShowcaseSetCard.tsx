'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ResolvedShowcaseSet } from './showcaseSets';

export interface ShowcaseSetCardProps {
  set: ResolvedShowcaseSet;
  onNavigate: (href: string, triggerEl?: HTMLElement | null, id?: string) => void;
}

/**
 * Pure photo-only Set card:
 * - Zero text cards or corner badge clutter below or over the image at rest.
 * - Clicking the photo opens /showcase/sets/[slug] directly.
 * - On hover ONLY:
 *   - When set.roomBgImage exists, the card crossfades to the empty furniture-free
 *     room behind the lifted cutout (-translate-y-1.5 scale-[1.028]) so zero
 *     duplicate table/sofa/chair peeks behind the lifted products.
 *   - Otherwise both layers stay scale-locked (no offset ghosting) while dimming
 *     the room background and popping the highlighted products layer + single shine swipe.
 */
function ShowcaseSetCardInner({ set, onNavigate }: ShowcaseSetCardProps) {
  const setHref = `/showcase/sets/${set.slug}`;
  const hasCleanRoomBg = Boolean(set.roomBgImage);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(setHref, e.currentTarget, set.slug);
  };

  return (
    <Link
      href={setHref}
      onClick={handleClick}
      aria-label={`View ${set.name}`}
      data-testid={`set-card-${set.slug}`}
      className="group relative block aspect-[16/10] w-full overflow-hidden bg-[#141311] focus-visible:outline-2 focus-visible:outline-[#FF7700] focus-visible:outline-offset-2"
    >
      {/* Rest Photo Layer */}
      <Image
        src={set.heroImage}
        alt={set.name}
        fill
        loading="lazy"
        sizes="(min-width: 1024px) 46vw, 100vw"
        className={`object-cover transition-[transform,filter,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          hasCleanRoomBg
            ? 'group-hover:scale-[1.012] group-hover:opacity-0'
            : 'group-hover:scale-[1.022] group-hover:brightness-[0.76] group-hover:saturate-[0.86]'
        }`}
      />

      {/* Furniture-Free Room Layer (crossfades in on hover so lifted products have zero ghost duplicate behind them) */}
      {set.roomBgImage ? (
        <Image
          src={set.roomBgImage}
          alt=""
          aria-hidden="true"
          fill
          loading="lazy"
          sizes="(min-width: 1024px) 46vw, 100vw"
          className="pointer-events-none object-cover opacity-0 brightness-[0.82] saturate-[0.9] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.012] group-hover:opacity-100"
        />
      ) : null}

      {/* Foreground Products-Only Cutout Layer: pops up & highlights on hover */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-[transform,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          hasCleanRoomBg
            ? 'group-hover:-translate-y-1.5 group-hover:scale-[1.028] group-hover:brightness-[1.08] group-hover:contrast-[1.05] group-hover:drop-shadow-[0_18px_28px_rgba(20,19,17,0.42)]'
            : 'group-hover:scale-[1.022] group-hover:brightness-[1.11] group-hover:contrast-[1.06] group-hover:drop-shadow-[0_14px_24px_rgba(20,19,17,0.38)]'
        }`}
      >
        <Image
          src={set.productsLayerImage}
          alt=""
          fill
          loading="lazy"
          sizes="(min-width: 1024px) 46vw, 100vw"
          className="object-cover"
        />

        {/* Hover-only once-per-hover specular shine swipe clipped strictly to products mask */}
        <div
          className="df-set-shine-layer absolute inset-0"
          style={{
            WebkitMaskImage: `url(${set.productsLayerImage})`,
            maskImage: `url(${set.productsLayerImage})`,
            WebkitMaskSize: 'cover',
            maskSize: 'cover',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
          }}
        />
      </div>

      {/* Subtle bottom scrim on touch viewports so "View set" indicator remains legible */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden [@media(hover:none)]:block absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#141311]/65 via-[#141311]/20 to-transparent"
      />

      {/* Subtle hover indicator (visible at rest on touch devices without hover) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-10 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/94 backdrop-blur-md text-[#141311] text-[11.5px] font-medium uppercase tracking-[0.1em] shadow-[0_8px_24px_rgba(20,19,17,0.18)] opacity-0 [@media(hover:none)]:opacity-100 translate-y-1.5 [@media(hover:none)]:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0"
      >
        <span>View set</span>
        <ArrowRight
          className="w-3.5 h-3.5 text-[#FF7700] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
          strokeWidth={2}
        />
      </div>
    </Link>
  );
}

export const ShowcaseSetCard = React.memo(ShowcaseSetCardInner);
