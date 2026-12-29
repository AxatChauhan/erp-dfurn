'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Eye, Plus, SlidersHorizontal } from 'lucide-react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import {
  CrossfadeProductImage,
  MorphIcon,
  usePulseConfirm,
} from './ShowcaseMicroUI';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';

export interface ShowcaseProductCardProps {
  product: D2CProduct;
  selectedSwatchIndex: number;
  staggerIndex?: number;
  onSelectSwatch: (productId: string, swatchIndex: number) => void;
  onOpenCustomize?: (product: D2CProduct, triggerEl?: HTMLElement | null) => void;
  onAddToBag: (product: D2CProduct, swatchName: string) => void;
  onNavigate?: (href: string, triggerEl?: HTMLElement | null, productId?: string) => void;
}

const prefetchedUrls = new Set<string>();

function prefetchUrl(url: string) {
  if (typeof window === 'undefined' || !url || prefetchedUrls.has(url)) return;
  prefetchedUrls.add(url);
  const img = new window.Image();
  img.src = url;
}

/**
 * Combines the previous D2C showcase features (Split-Plane Floor Shadow Parallax,
 * CrossfadeProductImage live color-variant swapping, MorphIcon pulse confirm,
 * and Customize modal trigger) with hover cutout-to-lifestyle room swap on #FFFFFF.
 */
function ShowcaseProductCardInner({
  product,
  selectedSwatchIndex,
  staggerIndex = 0,
  onSelectSwatch,
  onOpenCustomize,
  onAddToBag,
  onNavigate,
}: ShowcaseProductCardProps) {
  const { confirmed: addedPulse, triggerConfirm } = usePulseConfirm(950);
  const [showRoomPreview, setShowRoomPreview] = useState(false);
  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const isPngCutout = (activeSwatch.image || product.image).toLowerCase().endsWith('.png');
  const displayScale = product.photoScale ?? 1;
  const href = `/showcase/products/${product.id}`;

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

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !onNavigate) return;
    e.preventDefault();
    onNavigate(href, e.currentTarget, product.id);
  };

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToBag(product, activeSwatch.name);
    triggerConfirm();
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ '--stagger-idx': staggerIndex } as React.CSSProperties}
      className="df-pc df-pc-container df-stagger-item group flex flex-col justify-between"
    >
      {/* Boxless shadowless stage directly on plain page background + hover/tap lifestyle swap */}
      <div className="relative">
        <Link
          href={href}
          onClick={handleLinkClick}
          onMouseEnter={() => prefetchUrl(product.lifestyleImage)}
          onFocus={() => prefetchUrl(product.lifestyleImage)}
          style={{ '--ps': displayScale } as React.CSSProperties}
          className="group/media relative block aspect-[4/4.35] w-full bg-transparent overflow-hidden"
        >
          <div className="df-stage w-full h-full relative">
            <div
              className={`absolute inset-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/media:opacity-0 group-focus-visible/media:opacity-0 ${
                showRoomPreview ? 'opacity-0' : ''
              }`}
            >
              <CrossfadeProductImage
                src={activeSwatch.image || product.image}
                alt={`${product.name} in ${activeSwatch.name}`}
                fill
                sizes="(min-width: 1280px) 30vw, (min-width: 768px) 33vw, 50vw"
                className={`df-ph object-contain p-3 sm:p-4 ${isPngCutout ? 'df-ph-multiply' : ''}`}
              />
            </div>
          </div>

          <Image
            src={product.lifestyleImage}
            alt={`${product.name} in a room`}
            fill
            loading="lazy"
            sizes="(min-width: 1280px) 30vw, (min-width: 768px) 33vw, 50vw"
            data-testid={`product-lifestyle-${product.id}`}
            className={`object-cover transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/media:opacity-100 group-hover/media:scale-100 group-focus-visible/media:opacity-100 group-focus-visible/media:scale-100 ${
              showRoomPreview ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'
            }`}
          />

          {'readyToDeliver' in product && (product as { readyToDeliver?: boolean }).readyToDeliver ? (
            <span
              data-testid={`product-ready-${product.id}`}
              className="pointer-events-none absolute right-3 top-3 px-2.5 py-1 rounded-full bg-[#27AE60] text-white text-[10px] font-semibold uppercase tracking-[0.08em]"
            >
              Ready to deliver
            </span>
          ) : null}

          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 bottom-3 px-2.5 py-1 rounded-full bg-white/92 text-[#141311] text-[10px] font-medium uppercase tracking-[0.1em] backdrop-blur-sm opacity-0 translate-y-1 transition-all duration-300 group-hover/media:opacity-100 group-hover/media:translate-y-0"
          >
            In a room
          </span>
        </Link>

        {/* Touch-only labeled toggle to preview lifestyle vs studio cutout (positioned top-left to clear Ready badge) */}
        <button
          type="button"
          data-df-compact="true"
          aria-pressed={showRoomPreview}
          aria-label={showRoomPreview ? `Show ${product.name} studio cutout` : `Preview ${product.name} in a room`}
          onClick={() => setShowRoomPreview((prev) => !prev)}
          className={`hidden [@media(hover:none)]:inline-flex items-center gap-1.5 absolute top-2.5 left-2.5 z-10 h-9 px-3 rounded-full border text-[11px] font-medium uppercase tracking-[0.06em] backdrop-blur-md cursor-pointer df-squash-press ${
            showRoomPreview
              ? 'bg-[#141311]/90 text-white border-[#141311]'
              : 'bg-white/92 text-[#141311] border-[#e6e3dd]'
          }`}
        >
          <MorphIcon
            swapped={showRoomPreview}
            primary={<Eye className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />}
            secondary={<Check className="w-3.5 h-3.5 text-[#FF7700]" strokeWidth={1.75} aria-hidden="true" />}
            className="w-3.5 h-3.5"
          />
          <span>{showRoomPreview ? 'Studio' : 'Room'}</span>
        </button>
      </div>

      {/* Meta footer */}
      <div className="pt-3.5 space-y-2.5">
        <div className="df-pc-meta-head flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={href}
              onClick={handleLinkClick}
              className="block text-[15px] font-medium tracking-[-0.015em] text-[#141311] truncate hover:text-[#FF7700] transition-colors"
            >
              {product.name}
            </Link>
            <p className="df-follow-detail text-[12px] text-[#726d64] truncate mt-0.5">
              <CipherText
                text={activeSwatch.name}
                triggerKey={`${product.id}-${selectedSwatchIndex}`}
                durationMs={220}
              />
              {' · '}
              <span>{product.rangeLabel}</span>
            </p>
          </div>

          <CountUpPrice
            value={product.numericPrice}
            className="text-[14px] font-semibold shrink-0 pt-0.5"
          />
        </div>

        <div className="df-pc-actions flex items-center justify-between gap-2">
          {/* Swatch dots: clicking updates product cutout color immediately */}
          <div
            className="flex items-center flex-nowrap -ml-1 min-w-0"
            role="group"
            aria-label={`Finishes for ${product.name}`}
          >
            {product.swatches.slice(0, 4).map((sw, idx) => {
              const selected = idx === selectedSwatchIndex;
              return (
                <button
                  key={sw.name}
                  type="button"
                  data-df-compact="true"
                  title={sw.name}
                  aria-label={`Select ${sw.name}`}
                  aria-pressed={selected}
                  onMouseEnter={() => prefetchUrl(sw.image)}
                  onFocus={() => prefetchUrl(sw.image)}
                  onClick={() => onSelectSwatch(product.id, idx)}
                  className="min-w-[30px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5 transition-colors df-squash-press"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border border-black/15 transition-transform duration-200 ${
                      selected ? 'ring-1 ring-offset-2 ring-[#FF7700] scale-110' : 'opacity-85'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                </button>
              );
            })}
            {product.swatches.length > 4 ? (
              <span className="text-[11px] text-[#726d64] pl-1 tabular-nums shrink-0">
                +{product.swatches.length - 4}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenCustomize ? (
              <button
                type="button"
                aria-label={`Customize ${product.name}`}
                onClick={(e) => onOpenCustomize(product, e.currentTarget)}
                className="min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 rounded-full border border-[#e6e3dd] text-[#4b4842] hover:border-[#FF7700] hover:text-[#FF7700] inline-flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors df-squash-press"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Custom</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleAdd}
              aria-label={`Add ${product.name} to cart`}
              className={`min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 sm:px-3 rounded-full text-[11px] font-medium uppercase tracking-[0.08em] inline-flex items-center gap-1.5 cursor-pointer transition-colors df-squash-press ${
                addedPulse
                  ? 'bg-[#FF7700] text-white df-pulse-confirm'
                  : 'bg-[#141311] text-white hover:bg-[#FF7700]'
              }`}
            >
              <MorphIcon
                swapped={addedPulse}
                primary={<Plus className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />}
                secondary={<Check className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />}
                className="w-3 h-3"
              />
              <span>{addedPulse ? 'Added' : 'Add'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export const ShowcaseProductCard = React.memo(ShowcaseProductCardInner);
