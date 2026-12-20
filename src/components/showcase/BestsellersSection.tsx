'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getBestsellerProducts } from './d2cCatalogEnrichment';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { useShowcase } from './ShowcaseContext';
import { CipherText } from './CipherText';

export function BestsellersSection() {
  const { selectedSwatches, selectSwatch, addToBag, openCustomize, navigateWithOrigin } =
    useShowcase();
  // User requested exactly 3 best sellers (all 3 support real live color-variant cutouts)
  const bestsellers = useMemo(() => getBestsellerProducts(3), []);

  return (
    <section
      id="sec-bestsellers"
      data-testid="d2c-bestsellers"
      aria-label="Bestselling furniture"
      className="bg-white text-[#141311] px-5 sm:px-8 lg:px-12 py-20 sm:py-28"
    >
      <div className="max-w-[1440px] mx-auto space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Most requested
            </p>
            <CipherText
              text="Bestsellers"
              as="h2"
              inView
              className="text-[clamp(1.85rem,3.4vw,3rem)] font-medium tracking-[-0.035em] leading-[1.05]"
            />
          </div>

          <Link
            href="/showcase/products"
            onClick={(e) => {
              e.preventDefault();
              navigateWithOrigin('/showcase/products', e.currentTarget);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium uppercase tracking-[0.08em] text-[#141311] border-b border-[#FF7700] pb-1 hover:text-[#FF7700] transition-colors"
          >
            <span>View all pieces</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-10">
          {bestsellers.map((product) => (
            <ShowcaseProductCard
              key={product.id}
              product={product}
              selectedSwatchIndex={selectedSwatches[product.id] ?? 0}
              onSelectSwatch={selectSwatch}
              onOpenCustomize={(p, el) => openCustomize(p.id, el)}
              onAddToBag={addToBag}
              onNavigate={navigateWithOrigin}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
