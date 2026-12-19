'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Plus } from 'lucide-react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';

export interface ShowcaseProductCardProps {
  product: D2CProduct;
  selectedSwatchIndex: number;
  staggerIndex?: number;
  onSelectSwatch: (productId: string, swatchIndex: number) => void;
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
 * Frameless Lujo-style product card:
 * - Soft #f3eee4 architectural plinth on #fbf7ef canvas
 * - Hover / focus-within crossfades from cutout photo to in-use lifestyle photo
 * - Shimmering Indian ₹ price via CountUpPrice
 * - Swatch selector + pulse-confirm quick Add button
 */
export function ShowcaseProductCard({
  product,
  selectedSwatchIndex,
  onSelectSwatch,
  onAddToBag,
  onNavigate,
}: ShowcaseProductCardProps) {
  const [addedPulse, setAddedPulse] = useState(false);
  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const href = `/showcase/products/${product.id}`;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !onNavigate) return;
    e.preventDefault();
    onNavigate(href, e.currentTarget, product.id);
  };

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToBag(product, activeSwatch.name);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 950);
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      className="group flex flex-col justify-between"
    >
      {/* Plinth Image Stage: cutout <-> in-use lifestyle swap scoped strictly to link */}
      <Link
        href={href}
        onClick={handleLinkClick}
        onMouseEnter={() => prefetchUrl(product.lifestyleImage)}
        onFocus={() => prefetchUrl(product.lifestyleImage)}
        className="group/media relative block aspect-[4/4.35] w-full bg-[#f3eee4] overflow-hidden"
      >
        <Image
          src={activeSwatch.image || product.image}
          alt={product.name}
          fill
          sizes="(min-width: 1280px) 24vw, (min-width: 768px) 33vw, 50vw"
          className="object-contain p-6 sm:p-8 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/media:opacity-0 group-hover/media:scale-[1.03] group-focus-visible/media:opacity-0"
        />

        <Image
          src={product.lifestyleImage}
          alt={`${product.name} in a room`}
          fill
          sizes="(min-width: 1280px) 24vw, (min-width: 768px) 33vw, 50vw"
          data-testid={`product-lifestyle-${product.id}`}
          className="object-cover opacity-0 scale-[1.02] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/media:opacity-100 group-hover/media:scale-100 group-focus-visible/media:opacity-100 group-focus-visible/media:scale-100"
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 bottom-3 px-2.5 py-1 rounded-full bg-[#fbf7ef]/88 text-[#141311] text-[10px] uppercase tracking-[0.1em] backdrop-blur-sm opacity-0 translate-y-1 transition-all duration-300 group-hover/media:opacity-100 group-hover/media:translate-y-0"
        >
          In a room
        </span>
      </Link>

      {/* Frameless meta footer */}
      <div className="pt-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={href}
              onClick={handleLinkClick}
              className="block text-[15px] font-medium tracking-[-0.015em] text-[#141311] truncate hover:opacity-70 transition-opacity"
            >
              {product.name}
            </Link>
            <p className="text-[12px] text-[#5a564f] truncate mt-0.5">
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
            className="text-[14px] font-medium shrink-0 pt-0.5"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          {/* Swatch dots (28px hit target) */}
          <div
            className="flex items-center flex-wrap -ml-1"
            role="group"
            aria-label={`Finishes for ${product.name}`}
          >
            {product.swatches.slice(0, 5).map((sw, idx) => {
              const selected = idx === selectedSwatchIndex;
              return (
                <button
                  key={sw.name}
                  type="button"
                  title={sw.name}
                  aria-label={`Select ${sw.name}`}
                  aria-pressed={selected}
                  onMouseEnter={() => prefetchUrl(sw.image)}
                  onFocus={() => prefetchUrl(sw.image)}
                  onClick={() => onSelectSwatch(product.id, idx)}
                  className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5 transition-colors"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border border-black/15 transition-transform duration-200 ${
                      selected ? 'ring-1 ring-offset-2 ring-[#141311] scale-105' : 'opacity-85'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                </button>
              );
            })}
            {product.swatches.length > 5 ? (
              <span className="text-[11px] text-[#7c766d] pl-1 tabular-nums">
                +{product.swatches.length - 5}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            aria-label={`Add ${product.name} to cart`}
            className={`h-8 px-3 rounded-full text-[11px] font-medium uppercase tracking-[0.08em] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
              addedPulse
                ? 'bg-[#141311] text-[#fbf7ef]'
                : 'border border-[#cfc7b8] text-[#141311] hover:border-[#141311] hover:bg-[#141311] hover:text-[#fbf7ef]'
            }`}
          >
            {addedPulse ? (
              <>
                <Check className="w-3 h-3" aria-hidden="true" />
                <span>Added</span>
              </>
            ) : (
              <>
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
