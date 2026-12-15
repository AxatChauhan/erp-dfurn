'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import type { ShowcaseProduct } from './showcaseData';

export interface CustomizeModalProps {
  product: ShowcaseProduct | null;
  selectedSwatchIndex: number;
  onSelectSwatch: (productId: ShowcaseProduct['id'], swatchIndex: number) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
  onClose: () => void;
}

/**
 * Instant finish & material customizer modal inspired by Oakywood & Ditre Italia PDPs.
 */
export function CustomizeModal({
  product,
  selectedSwatchIndex,
  onSelectSwatch,
  onAddToBag,
  onClose,
}: CustomizeModalProps) {
  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];

  const isPng = activeSwatch.image.toLowerCase().endsWith('.png');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white text-[#18181B] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-black/10">
        <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FF7700]">
              Customize Finish · {product.collectionCategory ?? product.category}
            </span>
            <h3 id="customize-modal-title" className="text-base font-semibold text-[#111111]">
              {product.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize modal"
            className="w-8 h-8 rounded-full bg-[#F4F3ED] hover:bg-black hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-[#f2f0eb] rounded-xl p-4 flex items-center justify-center h-48 relative overflow-hidden">
            <Image
              key={activeSwatch.image}
              src={activeSwatch.image}
              alt={`${product.name} in ${activeSwatch.name}`}
              width={480}
              height={300}
              quality={85}
              className={`max-h-40 w-auto object-contain transition-all duration-300 ${
                isPng ? 'mix-blend-multiply brightness-[1.05] contrast-[1.05]' : ''
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF8F5] border border-black/5 rounded-xl p-3">
            <div>
              <span className="text-[#666666] block">Dimensions</span>
              <strong className="text-[#111111] font-medium">{product.dimensions}</strong>
            </div>
            <div>
              <span className="text-[#666666] block">Construction</span>
              <strong className="text-[#111111] font-medium">{product.materials}</strong>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-[#666666]">Starting Price</span>
            <strong className="text-base text-[#111111]">{product.priceLabel}</strong>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#333333] block">
              Select Cushion / Frame Shade
            </span>
            <div className="flex flex-wrap gap-2">
              {product.swatches.map((swatch, idx) => {
                const isSelected = idx === selectedSwatchIndex;
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectSwatch(product.id, idx)}
                    className={`px-3 py-1.5 rounded-full border text-xs flex items-center gap-2 transition cursor-pointer ${
                      isSelected
                        ? 'border-black bg-black text-white'
                        : 'border-black/15 bg-white text-[#333333] hover:border-black/40'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span>{swatch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => onAddToBag(product, activeSwatch.name)}
              className="flex-1 py-2.5 rounded-full bg-black hover:bg-[#FF7700] text-white text-xs font-semibold transition cursor-pointer"
            >
              Add Custom Selection to Bag
            </button>
            <Link
              href={`/showcase/products/${product.id}`}
              onClick={onClose}
              className="px-4 py-2.5 rounded-full border border-black/15 hover:border-black text-xs font-medium text-[#111111] flex items-center justify-center gap-1.5 transition"
            >
              Full Specs <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
