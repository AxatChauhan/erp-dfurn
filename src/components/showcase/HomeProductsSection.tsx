'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  SHOWCASE_PRODUCTS,
  STONE_BACKDROP_STYLE,
  type ShowcaseProduct,
  type ShowcaseProductId,
} from './showcaseData';
import { ShowcaseProductCard } from './ShowcaseProductCard';

export interface HomeProductsSectionProps {
  products: ShowcaseProduct[];
  selectedSwatches: Record<ShowcaseProductId, number>;
  onSelectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  onOpenCustomize: (product: ShowcaseProduct) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
}

/**
 * Home Page Product Grid featuring Split-Plane Floor Shadow Parallax cards across
 * both Signature concepts and real photographed inventory pieces.
 */
export function HomeProductsSection({
  products,
  selectedSwatches,
  onSelectSwatch,
  onOpenCustomize,
  onAddToBag,
}: HomeProductsSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const showcaseSlice = products.slice(0, showAll ? 8 : 3);

  return (
    <section
      id="sec-products"
      className="relative px-5 sm:px-10 py-8 sm:py-10 overflow-hidden"
      style={STONE_BACKDROP_STYLE}
    >
      <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-4xl font-medium tracking-tight text-[#1c1b19] leading-tight">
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
                !showAll ? 'bg-[#1c1b19] text-white' : 'text-[#46443f] hover:text-black'
              }`}
            >
              Featured (3)
            </button>
            <button
              type="button"
              aria-pressed={showAll}
              onClick={() => setShowAll(true)}
              className={`px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer ${
                showAll ? 'bg-[#1c1b19] text-white' : 'text-[#46443f] hover:text-black'
              }`}
            >
              View More ({Math.min(8, products.length)})
            </button>
          </div>
        </div>

        {showcaseSlice.length === 0 ? (
          <div className="bg-white/80 border border-black/10 rounded-xl p-8 text-center text-sm text-[#46443f]">
            No showcase pieces match your search filter. Clear the search bar to see all pieces.
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-5 ${
              showAll && showcaseSlice.length > 3 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'
            }`}
          >
            {showcaseSlice.map((product) => (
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
            <span className="text-sm sm:text-base font-medium text-[#1c1b19] group-hover:text-[#FF7700] transition">
              See full collection ({SHOWCASE_PRODUCTS.length} pieces)
            </span>
            <span className="w-10 h-6 rounded-full bg-black/10 group-hover:bg-[#1c1b19] group-hover:text-white flex items-center justify-center transition">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
