'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import {
  CrossfadeProductImage,
  computeClampedOriginVars,
  useAnimatedPresence,
  type TriggerOrigin,
} from './ShowcaseMicroUI';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';

export interface CustomizeModalProps {
  product: D2CProduct | null;
  selectedSwatchIndex: number;
  origin?: TriggerOrigin | null;
  onSelectSwatch: (productId: string, swatchIndex: number) => void;
  onAddToBag: (product: D2CProduct, swatchName: string) => void;
  onClose: () => void;
}

/**
 * Quick Finish Customizer Modal (restored from previous D2C release & aligned
 * with white + #FF7700 D'furn branding, CrossfadeProductImage, and CountUpPrice).
 */
export function CustomizeModal({
  product,
  selectedSwatchIndex,
  origin = null,
  onSelectSwatch,
  onAddToBag,
  onClose,
}: CustomizeModalProps) {
  const { shouldRender, isClosing } = useAnimatedPresence(Boolean(product), 175);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!shouldRender || !product) return null;

  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const isPng = activeSwatch.image.toLowerCase().endsWith('.png');
  const vp =
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 };
  const originVars = computeClampedOriginVars(origin, vp, 'dialog') as React.CSSProperties;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      data-testid="d2c-customize-modal"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={originVars}
        className={`df-origin-panel ${
          isClosing ? 'df-origin-panel-exit' : 'df-origin-panel-enter'
        } bg-white text-[#141311] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#e6e3dd]`}
      >
        <div className="px-5 py-4 border-b border-[#e6e3dd] flex items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FF7700]">
              Customize Finish · {product.rangeLabel}
            </span>
            <h3 id="customize-modal-title" className="text-base font-semibold text-[#141311]">
              {product.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize modal"
            className="w-8 h-8 rounded-full bg-[#f7f6f4] hover:bg-[#FF7700] hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-[#f7f6f4] rounded-xl p-4 flex items-center justify-center h-52 relative overflow-hidden">
            <CrossfadeProductImage
              src={activeSwatch.image || product.image}
              alt={`${product.name} in ${activeSwatch.name}`}
              fill
              sizes="440px"
              className={`object-contain p-4 ${isPng ? 'df-ph-multiply' : ''}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#f7f6f4] border border-[#e6e3dd] rounded-xl p-3">
            <div>
              <span className="text-[#726d64] block">Dimensions</span>
              <strong className="text-[#141311] font-medium">{product.dimensions}</strong>
            </div>
            <div>
              <span className="text-[#726d64] block">Construction</span>
              <strong className="text-[#141311] font-medium">{product.materials}</strong>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-[#726d64]">
              Finish:{' '}
              <CipherText
                text={activeSwatch.name}
                triggerKey={`${product.id}-${selectedSwatchIndex}`}
                className="font-medium text-[#141311]"
              />
            </span>
            <CountUpPrice value={product.numericPrice} className="text-base font-semibold" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#4b4842] block">
              Select Cushion / Frame Color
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
                        ? 'border-[#141311] bg-[#141311] text-white'
                        : 'border-[#e6e3dd] bg-white text-[#141311] hover:border-[#FF7700]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span>{swatch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onAddToBag(product, activeSwatch.name);
                onClose();
              }}
              className="flex-1 py-2.5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold transition cursor-pointer"
            >
              Add to Cart · <CountUpPrice value={product.numericPrice} tone="light" />
            </button>
            <Link
              href={`/showcase/products/${product.id}`}
              onClick={onClose}
              className="px-4 py-2.5 rounded-full border border-[#e6e3dd] hover:border-[#141311] text-xs font-medium text-[#141311] flex items-center justify-center gap-1.5 transition"
            >
              <span>Full Specs</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
