'use client';

import React from 'react';
import Link from 'next/link';
import { Check, ShoppingCart } from 'lucide-react';
import type { ShowcaseProduct, ShowcaseProductId } from './showcaseData';
import {
  CrossfadeProductImage,
  MorphIcon,
  usePulseConfirm,
} from './ShowcaseMicroUI';

export interface ShowcaseProductCardProps {
  product: ShowcaseProduct;
  selectedSwatchIndex: number;
  staggerIndex?: number;
  onSelectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  onOpenCustomize: (product: ShowcaseProduct, triggerEl?: HTMLElement | null) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
  onNavigate?: (triggerEl?: HTMLElement | null, productId?: ShowcaseProductId) => void;
}

const prefetchedUrls = new Set<string>();

function prefetchImageUrl(url: string) {
  if (typeof window === 'undefined' || !url || prefetchedUrls.has(url)) return;
  prefetchedUrls.add(url);
  const img = new window.Image();
  img.src = url;
}

/**
 * Frameless product listing component: furniture cutouts float directly on the
 * canvas via mix-blend-multiply and Split-Plane Floor Shadow Parallax, with
 * Fitts-friendly 28px swatch hit targets, crossfading finish swaps, and
 * pulse-to-confirm bag actions.
 */
export function ShowcaseProductCard({
  product,
  selectedSwatchIndex,
  staggerIndex,
  onSelectSwatch,
  onOpenCustomize,
  onAddToBag,
  onNavigate,
}: ShowcaseProductCardProps) {
  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const isPngCutout = activeSwatch.image.toLowerCase().endsWith('.png');
  const displayScale = product.photoScale ?? 1;
  const { confirmed, triggerConfirm } = usePulseConfirm(1050);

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

  const handleBagClick = () => {
    onAddToBag(product, activeSwatch.name);
    triggerConfirm();
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={
        typeof staggerIndex === 'number'
          ? ({ '--stagger-idx': staggerIndex } as React.CSSProperties)
          : undefined
      }
      className={`df-pc group relative flex flex-col justify-between transition ${
        typeof staggerIndex === 'number' ? 'df-stagger-item' : ''
      }`}
    >
      <div className="px-1 pb-1.5 flex items-center justify-between gap-2 relative z-20">
        <div
          className="flex items-center gap-0.5 flex-wrap"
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
                onMouseEnter={() => prefetchImageUrl(sw.image)}
                onFocus={() => prefetchImageUrl(sw.image)}
                onClick={() => onSelectSwatch(product.id, idx)}
                className="w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer hover:bg-black/[0.04]"
              >
                <span
                  className={`w-4 h-4 rounded-full transition-all duration-200 ${
                    isSelected
                      ? 'ring-1 ring-offset-2 ring-black scale-110'
                      : 'opacity-85 group-hover:opacity-100'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              </button>
            );
          })}
          {product.swatches.length > 6 && (
            <span className="text-[10px] font-medium text-[#67645d] pl-1">
              +{product.swatches.length - 6}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => onOpenCustomize(product, e.currentTarget)}
          className="px-3 py-1 rounded-full bg-white/80 hover:bg-[#1c1b19] hover:text-white text-[#1c1b19] text-[11px] font-medium border border-[rgb(28_27_25_/_0.10)] transition cursor-pointer shrink-0"
        >
          Customize
        </button>
      </div>

      {/* Frameless Split-Plane Floor Shadow Parallax stage with smooth swatch crossfade */}
      <div className="relative" data-cursor="Inspect">
        <Link
          href={`/showcase/products/${product.id}`}
          onClick={(e) => onNavigate?.(e.currentTarget, product.id)}
          aria-label={`Inspect ${product.name} in ${activeSwatch.name}`}
          className="df-stage df-photo block w-full"
          style={{ '--ps': displayScale } as React.CSSProperties}
        >
          <span className="df-fshad" aria-hidden="true" />
          <CrossfadeProductImage
            src={activeSwatch.image}
            alt={`${product.name} in ${activeSwatch.name}`}
            quality={85}
            sizes="(max-width: 760px) 100vw, (max-width: 1280px) 50vw, 480px"
            className={`df-ph ${isPngCutout ? 'df-ph-multiply' : ''}`}
          />
        </Link>
      </div>

      {/* Frameless editorial metadata row */}
      <div className="df-meta pt-2.5 px-1 flex items-center justify-between gap-3 relative z-20">
        <Link
          href={`/showcase/products/${product.id}`}
          onClick={(e) => onNavigate?.(e.currentTarget, product.id)}
          className="min-w-0 flex-1 group/title"
        >
          <h3 className="text-xs sm:text-[13px] font-medium text-[#1c1b19] group-hover/title:text-[#FF7700] transition truncate">
            {product.name}
          </h3>
          <p className="text-[11px] text-[#67645d] mt-0.5 truncate tabular-nums">
            {product.priceLabel}{' '}
            <span key={activeSwatch.name} className="df-finish-swap text-[#888888]">
              · {activeSwatch.name}
            </span>
          </p>
        </Link>
        <button
          type="button"
          onClick={handleBagClick}
          aria-label={`Add ${product.name} to bag`}
          className={`px-3 py-1.5 rounded-full border shrink-0 flex items-center justify-center gap-1 text-[11px] font-medium transition cursor-pointer ${
            confirmed
              ? 'bg-[#27AE60] border-[#27AE60] text-white df-pulse-confirm'
              : 'bg-white/80 border-[rgb(28_27_25_/_0.12)] text-[#1c1b19] hover:bg-[#1c1b19] hover:border-[#1c1b19] hover:text-white'
          }`}
        >
          <MorphIcon
            swapped={confirmed}
            className="w-3.5 h-3.5"
            primary={<ShoppingCart className="w-3.5 h-3.5" strokeWidth={1.6} />}
            secondary={<Check className="w-3.5 h-3.5" strokeWidth={2} />}
          />
          <span>{confirmed ? 'Added' : 'Add'}</span>
        </button>
      </div>
    </article>
  );
}
