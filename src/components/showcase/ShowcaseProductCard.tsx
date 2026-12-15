'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Info, ShoppingCart } from 'lucide-react';
import type { ShowcaseProduct, ShowcaseProductId } from './showcaseData';

export interface ShowcaseProductCardProps {
  product: ShowcaseProduct;
  selectedSwatchIndex: number;
  onSelectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  onOpenCustomize: (product: ShowcaseProduct) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
}

/**
 * Product listing card using dfurn-d2c Effect 1 (Split-Plane Floor Shadow Parallax):
 * --px/--py pointer CSS custom properties move the furniture cutout forward while
 * counter-shifting the ground-plane .df-fshad shadow with zero React re-renders.
 */
export function ShowcaseProductCard({
  product,
  selectedSwatchIndex,
  onSelectSwatch,
  onOpenCustomize,
  onAddToBag,
}: ShowcaseProductCardProps) {
  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const isPngCutout = activeSwatch.image.toLowerCase().endsWith('.png');
  const displayScale = product.photoScale ?? 1;

  const onMove = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
    e.currentTarget.style.setProperty('--px', (nx - 0.5).toFixed(3));
    e.currentTarget.style.setProperty('--py', (ny - 0.5).toFixed(3));
  };

  const onLeave = (e: React.MouseEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--px', '0');
    e.currentTarget.style.setProperty('--py', '0');
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className="df-pc group relative bg-[#f2f0eb] border border-black/[0.06] rounded-[22px] overflow-hidden flex flex-col justify-between transition duration-300 hover:bg-[#faf9f6] hover:shadow-xl hover:border-black/15"
    >
      <div className="p-4 flex items-center justify-between gap-2 relative z-20">
        <div
          className="flex items-center gap-1.5 flex-wrap"
          role="group"
          aria-label={`Finishes for ${product.name}`}
        >
          {product.swatches.slice(0, 6).map((sw, idx) => {
            const isSelected = idx === selectedSwatchIndex;
            return (
              <button
                key={sw.name}
                type="button"
                title={sw.name}
                aria-label={`Select ${sw.name} finish for ${product.name}`}
                aria-pressed={isSelected}
                onClick={() => onSelectSwatch(product.id, idx)}
                className={`w-4 h-4 rounded-full transition cursor-pointer ${
                  isSelected
                    ? 'ring-1 ring-offset-2 ring-black scale-110'
                    : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
          {product.swatches.length > 6 && (
            <span className="text-[10px] font-medium text-[#67645d] pl-0.5">
              +{product.swatches.length - 6}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label={`Toggle specs popup for ${product.name}`}
            aria-expanded={mobileInfoOpen}
            onClick={() => setMobileInfoOpen((prev) => !prev)}
            className="sm:hidden [@media(hover:none)]:inline-flex w-6 h-6 rounded-full bg-white text-[#1c1b19] flex items-center justify-center shadow-xs hover:bg-black hover:text-white transition cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onOpenCustomize(product)}
            className="px-3 py-1 rounded-full bg-white text-[#1c1b19] text-[11px] font-medium shadow-xs hover:bg-[#1c1b19] hover:text-white transition cursor-pointer"
          >
            Customize
          </button>
        </div>
      </div>

      {/* Split-Plane Floor Shadow Parallax stage */}
      <div className="relative px-3" data-cursor="Inspect">
        <Link
          href={`/showcase/products/${product.id}`}
          aria-label={`Inspect ${product.name} in ${activeSwatch.name}`}
          className="df-stage df-photo block w-full"
          style={{ '--ps': displayScale } as React.CSSProperties}
        >
          <span className="df-fshad" aria-hidden="true" />
          <Image
            key={activeSwatch.image}
            src={activeSwatch.image}
            alt={`${product.name} in ${activeSwatch.name}`}
            fill
            quality={80}
            sizes="(max-width: 760px) 100vw, 33vw"
            className={`df-ph ${isPngCutout ? 'df-ph-multiply' : ''}`}
          />
        </Link>

        {/* Frosted Apple-glass Specs Pop-Up on card hover/focus or mobile Info tap */}
        <div
          data-testid={`info-popup-${product.id}`}
          style={{
            background: 'var(--glass-bg)',
            backdropFilter: 'var(--glass-backdrop)',
            WebkitBackdropFilter: 'var(--glass-backdrop)',
            border: 'var(--glass-border)',
            boxShadow: 'var(--glass-shadow)',
          }}
          className={`absolute left-4 right-4 bottom-2 z-30 rounded-2xl p-3 transition-all duration-200 ${
            mobileInfoOpen
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto'
          }`}
        >
          <div className="flex items-start justify-between gap-2 text-[11px] leading-snug">
            <div className="min-w-0 space-y-0.5">
              <div className="font-semibold text-[#1c1b19] truncate">{product.dimensions}</div>
              <div className="text-[#46443f] truncate">{product.materials}</div>
              <div className="text-[10px] font-semibold text-[#ff7700]">
                Dispatch · {product.leadTime}
              </div>
            </div>
            <Link
              href={`/showcase/products/${product.id}`}
              aria-label={`View full specs for ${product.name}`}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1c1b19] hover:bg-[#ff7700] text-white text-[10px] font-semibold transition"
            >
              Full Specs <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      <div className="df-meta m-3 bg-white/92 rounded-xl border border-black/5 flex items-stretch justify-between relative z-20 overflow-hidden">
        <Link
          href={`/showcase/products/${product.id}`}
          className="px-3.5 py-2.5 min-w-0 flex-1 hover:bg-black/[0.02] transition"
        >
          <h3 className="text-xs font-medium text-[#1c1b19] truncate">{product.name}</h3>
          <p className="text-[11px] text-[#67645d] mt-0.5 truncate">
            {product.priceLabel} <span className="text-[#888888]">· {activeSwatch.name}</span>
          </p>
        </Link>
        <button
          type="button"
          onClick={() => onAddToBag(product, activeSwatch.name)}
          aria-label={`Add ${product.name} to bag`}
          className="w-11 shrink-0 border-l border-black/10 flex items-center justify-center text-[#1c1b19] hover:bg-[#1c1b19] hover:text-white transition cursor-pointer"
        >
          <ShoppingCart className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
