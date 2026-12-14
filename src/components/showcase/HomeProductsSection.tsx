'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowRight, ShoppingCart } from 'lucide-react';
import type { ShowcaseProduct, ShowcaseProductId } from './showcaseData';

export interface HomeProductsSectionProps {
  products: ShowcaseProduct[];
  selectedSwatches: Record<ShowcaseProductId, number>;
  onSelectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  onOpenCustomize: (product: ShowcaseProduct) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
}

/**
 * Home Page Product Grid inspired by Reference 1 (Oakywood Essentials):
 * diagonal sunlit window shadow background, swatch dots, Customize pill, and instant bag button.
 */
export function HomeProductsSection({
  products,
  selectedSwatches,
  onSelectSwatch,
  onOpenCustomize,
  onAddToBag,
}: HomeProductsSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const visibleProducts = showAll ? products : products.slice(0, 3);

  return (
    <section
      id="sec-products"
      className="relative px-5 sm:px-10 py-14 sm:py-20 overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse at 72% 15%, rgba(255,255,255,0.88) 0%, rgba(244,243,237,0.72) 48%, rgba(229,226,219,0.85) 100%), repeating-linear-gradient(128deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 75px, rgba(0,0,0,0.04) 75px, rgba(0,0,0,0.04) 140px)',
      }}
    >
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-4xl font-medium tracking-tight text-[#111111] leading-tight">
            Signature Living &amp;
            <br />
            Outdoor Essentials.
          </h2>

          <div className="inline-flex rounded-full bg-white/85 border border-black/10 p-1 text-xs self-start">
            <button
              type="button"
              aria-pressed={!showAll}
              onClick={() => setShowAll(false)}
              className={`px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer ${
                !showAll ? 'bg-black text-white' : 'text-[#333333] hover:text-black'
              }`}
            >
              Featured (3)
            </button>
            <button
              type="button"
              aria-pressed={showAll}
              onClick={() => setShowAll(true)}
              className={`px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer ${
                showAll ? 'bg-black text-white' : 'text-[#333333] hover:text-black'
              }`}
            >
              View All ({products.length})
            </button>
          </div>
        </div>

        {visibleProducts.length === 0 ? (
          <div className="bg-white/80 border border-black/10 rounded-xl p-8 text-center text-sm text-[#555555]">
            No showcase pieces match your search filter. Clear the search bar to see all pieces.
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-5 ${
              showAll && visibleProducts.length > 3 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'
            }`}
          >
            {visibleProducts.map((product) => {
              const activeSwatchIdx = selectedSwatches[product.id] ?? 0;
              const activeSwatch = product.swatches[activeSwatchIdx] ?? product.swatches[0];

              return (
                <article
                  key={product.id}
                  className="bg-[#EFECE6]/90 backdrop-blur-xs border border-black/5 rounded-xs overflow-hidden flex flex-col justify-between transition hover:shadow-md"
                >
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5" role="group" aria-label={`Finishes for ${product.name}`}>
                      {product.swatches.map((sw, idx) => {
                        const isSelected = idx === activeSwatchIdx;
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
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenCustomize(product)}
                      className="px-3 py-1 rounded-full bg-white text-[#111111] text-[11px] font-medium shadow-xs hover:bg-black hover:text-white transition cursor-pointer"
                    >
                      Customize
                    </button>
                  </div>

                  <div className="px-5 py-3 h-52 flex items-center justify-center" data-cursor="Inspect">
                    <Image
                      src={product.image}
                      alt={product.name}
                      width={320}
                      height={220}
                      quality={80}
                      className="max-h-44 w-auto object-contain drop-shadow-sm transition-transform duration-300 hover:scale-105"
                    />
                  </div>

                  <div className="m-3 bg-white/90 rounded-xs border border-black/5 flex items-stretch justify-between">
                    <div className="px-3.5 py-2.5 min-w-0">
                      <h3 className="text-xs font-medium text-[#111111] truncate">{product.name}</h3>
                      <p className="text-[11px] text-[#666666] mt-0.5 truncate">
                        {product.priceLabel} <span className="text-[#888888]">• {activeSwatch.name}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToBag(product, activeSwatch.name)}
                      aria-label={`Add ${product.name} to bag`}
                      className="w-11 shrink-0 border-l border-black/10 flex items-center justify-center text-[#111111] hover:bg-black hover:text-white transition cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div>
          <a href="#sec-shop-look" className="inline-flex flex-col items-start gap-2 group">
            <span className="text-sm sm:text-base font-medium text-[#111111] group-hover:text-[#FF7700] transition">
              See full collection
            </span>
            <span className="w-10 h-6 rounded-full bg-black/10 group-hover:bg-black group-hover:text-white flex items-center justify-center transition">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
