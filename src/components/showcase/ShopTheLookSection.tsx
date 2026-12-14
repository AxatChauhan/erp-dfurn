'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react';
import type { ShopLookScene, ShowcaseProductId } from './showcaseData';

export interface ShopTheLookSectionProps {
  scenes: Record<'outdoor' | 'living', ShopLookScene>;
  onSelectProduct: (productId: ShowcaseProductId) => void;
}

/**
 * Dual "Shop the look" Interactive Scenes (Reference 3 / Nest & Noir style):
 * Look 01 Outdoor Patio & Look 02 Living Room with clickable floating links above products.
 */
export function ShopTheLookSection({ scenes, onSelectProduct }: ShopTheLookSectionProps) {
  const [activeLook, setActiveLook] = useState<'outdoor' | 'living'>('outdoor');
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [showAllLinks, setShowAllLinks] = useState(false);

  const scene = scenes[activeLook];
  const toggleLook = () => {
    setActiveLook((prev) => (prev === 'outdoor' ? 'living' : 'outdoor'));
    setActiveItemIndex(0);
  };

  return (
    <section id="sec-shop-look" className="bg-white px-5 sm:px-10 py-14 sm:py-20">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-[#111111]">
              Shop the look
            </h2>
            <div className="inline-flex rounded-full bg-[#F4F3ED] p-1 text-xs border border-black/5">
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
                      isSelected ? 'bg-black text-white' : 'text-[#333333] hover:text-black'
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
              className="px-3 py-1.5 rounded-full border border-black/15 text-xs font-medium text-[#111111] hover:bg-[#F4F3ED] transition cursor-pointer"
            >
              {showAllLinks ? 'Focus Active Product' : 'Show All Product Links'}
            </button>
            <button
              type="button"
              onClick={toggleLook}
              aria-label="Previous look scene"
              className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-[#111111] hover:bg-black hover:text-white transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleLook}
              aria-label="Next look scene"
              className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-[#111111] hover:bg-black hover:text-white transition cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          data-testid="shop-look-stage"
          className="relative rounded-xl overflow-hidden bg-[#EAE7E0] shadow-md h-[340px] sm:h-[540px]"
        >
          <Image
            src={scene.image}
            alt={scene.alt}
            fill
            quality={85}
            sizes="100vw"
            className="object-cover object-center transition-opacity duration-500"
          />

          {scene.items.map((item, idx) => {
            const isActive = idx === activeItemIndex;
            const showPopover = showAllLinks || isActive;

            return (
              <React.Fragment key={`${scene.id}-${item.productId}-${idx}`}>
                <button
                  type="button"
                  aria-label={`Highlight ${item.name}`}
                  aria-pressed={isActive}
                  onClick={() => setActiveItemIndex(idx)}
                  style={{ left: `${item.xPercent}%`, top: `${item.yPercent}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full backdrop-blur-xs border border-white flex items-center justify-center transition cursor-pointer ${
                    isActive ? 'bg-white/75 ring-2 ring-white scale-110' : 'bg-white/40 hover:bg-white/65'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-white shadow" />
                </button>

                {showPopover && (
                <button
                  type="button"
                  data-testid="shop-look-popover"
                  data-cursor="View Item"
                  onClick={() => onSelectProduct(item.productId)}
                    style={{
                      left: `clamp(12px, ${item.cardLeftPercent}%, calc(100% - var(--card-clamp)))`,
                      top: `clamp(12px, ${item.cardTopPercent}%, calc(100% - 76px))`,
                    }}
                    className={`[--card-clamp:232px] sm:[--card-clamp:257px] absolute z-30 bg-white/95 hover:bg-white text-left rounded-md shadow-xl border border-black/10 p-2 sm:p-2.5 items-center gap-2.5 w-[220px] sm:w-[245px] transition hover:scale-[1.02] cursor-pointer ${
                      isActive ? 'flex' : 'hidden md:flex'
                    }`}
                  >
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded bg-[#F4F3ED] shrink-0 flex items-center justify-center p-1">
                      <Image
                        src={item.image}
                        alt={item.name}
                        width={48}
                        height={48}
                        quality={75}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] sm:text-xs font-medium text-[#111111] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5 mt-0.5">
                        <span className="text-[#888888] line-through">{item.oldPriceLabel}</span>
                        <span className="font-semibold text-[#C25438]">{item.priceLabel}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#666666] shrink-0" />
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {scene.items.map((item, idx) => {
            const isSelected = idx === activeItemIndex;
            return (
              <button
                key={`${scene.id}-strip-${item.productId}-${idx}`}
                type="button"
                onClick={() => {
                  setActiveItemIndex(idx);
                  onSelectProduct(item.productId);
                }}
                className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-black bg-[#FAF8F5]'
                    : 'border-black/10 bg-white hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded bg-[#F4F3ED] p-1 shrink-0 flex items-center justify-center">
                    <Image
                      src={item.image}
                      alt={item.name}
                      width={44}
                      height={44}
                      quality={75}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#111111] truncate">{item.name}</div>
                    <div className="text-xs text-[#C25438] font-semibold">{item.priceLabel}</div>
                  </div>
                </div>
                <span className="text-xs px-2.5 py-1 rounded-full bg-black text-white shrink-0">
                  View
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
