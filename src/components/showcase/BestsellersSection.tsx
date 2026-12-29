'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getBestsellerProducts } from './d2cCatalogEnrichment';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { useShowcase } from './ShowcaseContext';
import { CipherText } from './CipherText';

export function BestsellersSection() {
  const { selectedSwatches, selectSwatch, addToBag, openCustomize, navigateWithOrigin, catalogProducts } =
    useShowcase();
  const bestsellers = useMemo(() => {
    const live = catalogProducts.filter((p) => p.isBestseller);
    if (live.length >= 3) return live.slice(0, 3);
    if (catalogProducts.length > 0) {
      const rest = catalogProducts.filter((p) => !p.isBestseller);
      return [...live, ...rest].slice(0, 3);
    }
    return getBestsellerProducts(3);
  }, [catalogProducts]);

  return (
    <section
      id="sec-bestsellers"
      data-testid="d2c-bestsellers"
      data-d2c-snap-section="true"
      aria-label="Bestselling furniture"
      className="bg-white text-[#141311] px-5 sm:px-8 lg:px-12 py-10 lg:py-0 lg:h-[100svh] lg:min-h-[520px] lg:max-h-[920px] flex flex-col justify-center overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto space-y-5 lg:space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Most requested
            </p>
            <CipherText
              text="Bestsellers"
              as="h2"
              inView
              className="text-[clamp(1.65rem,2.9vw,2.65rem)] font-medium tracking-[-0.035em] leading-[1.05]"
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

        <div className="flex overflow-x-auto gap-4 -mx-5 px-5 sm:-mx-8 sm:px-8 pb-2 snap-x snap-mandatory df-no-scrollbar df-mask-edges-x df-rubberband-x md:overflow-visible md:mx-0 md:px-0 md:pb-0 md:[mask-image:none] md:[-webkit-mask-image:none] md:grid md:grid-cols-3 md:gap-x-6 md:gap-y-8">
          {bestsellers.map((product, idx) => (
            <div key={product.id} className="flex-[0_0_78vw] sm:flex-[0_0_46vw] md:w-auto snap-start">
              <ShowcaseProductCard
                product={product}
                staggerIndex={idx}
                selectedSwatchIndex={selectedSwatches[product.id] ?? 0}
                onSelectSwatch={selectSwatch}
                onOpenCustomize={(p, el) => openCustomize(p.id, el)}
                onAddToBag={addToBag}
                onNavigate={navigateWithOrigin}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
