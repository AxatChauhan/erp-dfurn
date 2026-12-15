'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react';
import type { ShopLookScene, ShowcaseProductId } from './showcaseData';
import { StageCraftOverlay, type JoineryCallout } from './StageCraftOverlay';

export interface ShopTheLookSectionProps {
  scenes: Record<'outdoor' | 'living', ShopLookScene>;
  onSelectProduct: (productId: ShowcaseProductId) => void;
}

/**
 * Dual "Shop the look" Interactive Scenes using the unified StageCraftOverlay
 * hairline pinpoint connectors & Apple frosted glass Info Pop-Ups across Outdoor
 * and Living room looks, plus bottom clickable product strip.
 */
export function ShopTheLookSection({ scenes, onSelectProduct }: ShopTheLookSectionProps) {
  const [activeLook, setActiveLook] = useState<'outdoor' | 'living'>('outdoor');
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [showAllLinks, setShowAllLinks] = useState(false);

  const scene = scenes[activeLook];

  const lookCallouts: JoineryCallout[] = useMemo(
    () =>
      scene.items.map((item, idx) => ({
        id: `${scene.id}-${item.productId}-${idx}`,
        part: item.name,
        detail: `${item.priceLabel} · Was ${item.oldPriceLabel}`,
        x: item.xPercent / 100,
        y: item.yPercent / 100,
        productId: item.productId,
        actionLabel: 'Inspect & finish',
      })),
    [scene]
  );

  const toggleLook = () => {
    setActiveLook((prev) => (prev === 'outdoor' ? 'living' : 'outdoor'));
    setActiveItemIndex(0);
  };

  return (
    <section id="sec-shop-look" className="bg-white px-5 sm:px-10 py-7 sm:py-8">
      <div className="max-w-7xl mx-auto space-y-3 sm:space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-[#1c1b19]">
              Shop the look
            </h2>
            <div className="inline-flex rounded-full bg-[#f2f0eb] p-1 text-xs border border-black/5">
              {(['outdoor', 'living'] as const).map((lookKey) => {
                const isSelected = activeLook === lookKey;
                return (
                  <button
                    key={lookKey}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setActiveLook(lookKey);
                      setActiveItemIndex(0);
                    }}
                    className={`px-3 py-1 rounded-full font-medium transition cursor-pointer ${
                      isSelected ? 'bg-[#1c1b19] text-white' : 'text-[#46443f] hover:text-black'
                    }`}
                  >
                    {scenes[lookKey].tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={showAllLinks}
              onClick={() => setShowAllLinks((v) => !v)}
              className="px-3 py-1.5 rounded-full border border-black/15 text-xs font-medium text-[#1c1b19] hover:bg-[#f2f0eb] transition cursor-pointer"
            >
              {showAllLinks ? 'Focus Active Product' : 'Show All Product Links'}
            </button>
            <button
              type="button"
              onClick={toggleLook}
              aria-label="Previous look scene"
              className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-[#1c1b19] hover:bg-[#1c1b19] hover:text-white transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleLook}
              aria-label="Next look scene"
              className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-[#1c1b19] hover:bg-[#1c1b19] hover:text-white transition cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-4 items-center">
          <div
            data-testid="shop-look-stage"
            className="relative rounded-[22px] overflow-hidden bg-[#EAE7E0] shadow-md aspect-[4/3] sm:aspect-video w-full"
          >
            <Image
              src={scene.image}
              alt={scene.alt}
              fill
              quality={85}
              sizes="(max-width: 1024px) 100vw, 75vw"
              className="object-cover object-center transition-opacity duration-500"
            />

            <StageCraftOverlay
              key={scene.id}
              layout="cover"
              imageAspect={1344 / 756}
              defaultInspect={true}
              showAllCards={showAllLinks}
              title={scene.title}
              callouts={lookCallouts}
              activeCalloutId={lookCallouts[activeItemIndex]?.id}
              onActiveChange={(callout) => {
                const found = lookCallouts.findIndex((c) => c.id === callout.id);
                if (found >= 0) setActiveItemIndex(found);
              }}
              onCalloutAction={(callout) => {
                if (callout.productId) onSelectProduct(callout.productId);
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
            {scene.items.map((item, idx) => {
              const isActive = idx === activeItemIndex;
              return (
                <button
                  key={`strip-${item.productId}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveItemIndex(idx);
                    onSelectProduct(item.productId);
                  }}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    isActive
                      ? 'border-[#1c1b19] bg-[#faf9f6] shadow-xs'
                      : 'border-black/10 bg-[#f2f0eb]/60 hover:bg-[#faf9f6]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-white shrink-0 flex items-center justify-center p-1 border border-black/5">
                      <Image
                        src={item.image}
                        alt={item.name}
                        width={44}
                        height={44}
                        quality={85}
                        className="w-full h-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1c1b19] truncate">{item.name}</div>
                      <div className="text-xs font-semibold text-[#FF7700]">{item.priceLabel}</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#1c1b19] text-white text-[11px] font-medium shrink-0 inline-flex items-center gap-1">
                    View <ChevronRight className="w-3 h-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
