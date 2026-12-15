'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Info, ShoppingCart } from 'lucide-react';
import type { ShowcaseProduct, ShowcaseProductId } from './showcaseData';

export interface ShowcaseProductCardProps {
  product: ShowcaseProduct;
  selectedSwatchIndex: number;
  onSelectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  onOpenCustomize: (product: ShowcaseProduct) => void;
  onAddToBag: (product: ShowcaseProduct, swatchName: string) => void;
}

/**
 * Architectural product card featuring live finish-variant image swapping,
 * pointer-tracked 3D hover parallax (rAF-throttled on fine pointers), and a
 * floating technical Info Pop-Up linking directly to the product detail page.
 */
export function ShowcaseProductCard({
  product,
  selectedSwatchIndex,
  onSelectSwatch,
  onOpenCustomize,
  onAddToBag,
}: ShowcaseProductCardProps) {
  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0, hovered: false });
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const canTilt = () => {
    if (typeof window === 'undefined') return false;
    const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return Boolean(fine && !reduced);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt() || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      setTilt({
        rx: Number((-ny * 6).toFixed(2)),
        ry: Number((nx * 8).toFixed(2)),
        tx: Number((nx * 8).toFixed(2)),
        ty: Number((ny * 6).toFixed(2)),
        hovered: true,
      });
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTilt({ rx: 0, ry: 0, tx: 0, ty: 0, hovered: false });
  };

  const imageTransform = tilt.hovered
    ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${tilt.tx}px, ${tilt.ty}px, 14px) scale(1.05)`
    : 'perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0px, 0px, 0px) scale(1)';

  return (
    <article
      data-testid={`product-card-${product.id}`}
      className="group relative bg-[#EFECE6]/92 backdrop-blur-xs border border-black/5 rounded-xs overflow-hidden flex flex-col justify-between transition duration-300 hover:shadow-xl hover:border-black/15"
    >
      <div className="p-4 flex items-center justify-between gap-2 relative z-20">
        <div className="flex items-center gap-1.5" role="group" aria-label={`Finishes for ${product.name}`}>
          {product.swatches.map((sw, idx) => {
            const isSelected = idx === selectedSwatchIndex;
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

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={`Toggle specs popup for ${product.name}`}
            aria-expanded={mobileInfoOpen}
            onClick={() => setMobileInfoOpen((prev) => !prev)}
            className="sm:hidden w-6 h-6 rounded-full bg-white text-[#111111] flex items-center justify-center shadow-xs hover:bg-black hover:text-white transition cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onOpenCustomize(product)}
            className="px-3 py-1 rounded-full bg-white text-[#111111] text-[11px] font-medium shadow-xs hover:bg-black hover:text-white transition cursor-pointer"
          >
            Customize
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative px-5 py-3 h-52 flex items-center justify-center overflow-visible"
        data-cursor="Inspect"
      >
        <Link
          href={`/showcase/products/${product.id}`}
          aria-label={`Inspect ${product.name} in ${activeSwatch.name}`}
          className="relative w-full h-full flex items-center justify-center"
        >
          <div
            data-testid={`parallax-stage-${product.id}`}
            style={{
              transform: imageTransform,
              transition: tilt.hovered
                ? 'transform 90ms ease-out'
                : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="w-full h-full flex items-center justify-center will-change-transform mix-blend-multiply"
          >
            <Image
              key={activeSwatch.image}
              src={activeSwatch.image}
              alt={`${product.name} — ${activeSwatch.name}`}
              width={320}
              height={220}
              quality={80}
              className="max-h-44 w-auto object-contain brightness-[1.05] contrast-[1.05]"
            />
          </div>
        </Link>

        {/* Floating architectural Info Pop-Up on hover/focus (or mobile Info toggle) */}
        <div
          data-testid={`info-popup-${product.id}`}
          className={`absolute left-3 right-3 bottom-1 z-30 rounded-xl bg-white/95 backdrop-blur-md border border-black/10 p-3 shadow-xl transition-all duration-200 ${
            mobileInfoOpen
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto'
          }`}
        >
          <div className="flex items-start justify-between gap-2 text-[11px] leading-snug">
            <div className="min-w-0 space-y-0.5">
              <div className="font-semibold text-[#111111] truncate">{product.dimensions}</div>
              <div className="text-[#555555] truncate">{product.materials}</div>
              <div className="text-[10px] font-medium text-[#FF7700]">
                Dispatch: {product.leadTime}
              </div>
            </div>
            <Link
              href={`/showcase/products/${product.id}`}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#111111] hover:bg-[#FF7700] text-white text-[10px] font-semibold transition"
            >
              Full Specs <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      <div className="m-3 bg-white/92 rounded-xs border border-black/5 flex items-stretch justify-between relative z-20">
        <Link
          href={`/showcase/products/${product.id}`}
          className="px-3.5 py-2.5 min-w-0 flex-1 hover:bg-black/[0.02] transition"
        >
          <h3 className="text-xs font-medium text-[#111111] truncate">{product.name}</h3>
          <p className="text-[11px] text-[#666666] mt-0.5 truncate">
            {product.priceLabel} <span className="text-[#888888]">• {activeSwatch.name}</span>
          </p>
        </Link>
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
}
