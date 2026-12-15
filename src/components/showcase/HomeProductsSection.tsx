'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ShowcaseProduct, ShowcaseProductId } from './showcaseData';
import { ShowcaseProductCard } from './ShowcaseProductCard';

export interface HomeProductsSectionProps {
  products: ShowcaseProduct[];
  selectedSwatches: Record<ShowcaseProductId, number>;
  onSelectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  onOpenCustomize: (product: ShowcaseProduct) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
}

/**
 * Home Page Product Grid inspired by Reference 1 (Oakywood Essentials):
 * diagonal sunlit window shadow background, swatch dots (with real variant swap),
 * 3D parallax hover Info Pop-Up cards, Customize pill, and instant bag button.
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
            {visibleProducts.map((product) => (
              <ShowcaseProductCard
                key={product.id}
                product={product}
                selectedSwatchIndex={selectedSwatches[product.id] ?? 0}
                onSelectSwatch={onSelectSwatch}
                onOpenCustomize={onOpenCustomize}
                onAddToBag={onAddToBag}
              />
            ))}
          </div>
        )}

        <div>
          <Link href="/showcase/products" className="inline-flex flex-col items-start gap-2 group">
            <span className="text-sm sm:text-base font-medium text-[#111111] group-hover:text-[#FF7700] transition">
              See full collection
            </span>
            <span className="w-10 h-6 rounded-full bg-black/10 group-hover:bg-black group-hover:text-white flex items-center justify-center transition">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
