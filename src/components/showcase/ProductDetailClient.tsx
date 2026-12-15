'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  SlidersHorizontal,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  SHOWCASE_PRODUCTS,
  type ShowcaseProduct,
} from './showcaseData';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { FloatingFooterSection } from './FloatingFooterSection';
import { useShowcase } from './ShowcaseContext';

export interface ProductDetailClientProps {
  product: ShowcaseProduct;
}

/**
 * Editorial Ditre Italia + Oakywood style Product Detail & Configurator Page (`/showcase/products/[id]`)
 * with pointer-tracked 3D studio stage, live color variant switching, and hairline technical specs.
 */
export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const { selectedSwatches, selectSwatch, addToBag, openCustomize } = useShowcase();
  const activeSwatchIdx = selectedSwatches[product.id] ?? 0;
  const activeSwatch = product.swatches[activeSwatchIdx] ?? product.swatches[0];

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0, active: false });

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

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt() || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      setTilt({
        rx: Number((-ny * 5).toFixed(2)),
        ry: Number((nx * 7).toFixed(2)),
        tx: Number((nx * 8).toFixed(2)),
        ty: Number((ny * 6).toFixed(2)),
        active: true,
      });
    });
  };

  const handleStagePointerLeave = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTilt({ rx: 0, ry: 0, tx: 0, ty: 0, active: false });
  };

  const relatedProducts = SHOWCASE_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 3);

  const stageTransform = tilt.active
    ? `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${tilt.tx}px, ${tilt.ty}px, 16px) scale(1.03)`
    : 'perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0px, 0px, 0px) scale(1)';

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] overflow-x-hidden">
      <ShowcaseNavbar variant="solid" />

      <main className="max-w-7xl mx-auto px-5 sm:px-10 pt-6 pb-16 space-y-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-4 text-xs">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[#666666]">
            <Link href="/showcase" className="hover:text-[#FF7700] transition">
              Showcase
            </Link>
            <span>/</span>
            <Link href="/showcase/products" className="hover:text-[#FF7700] transition">
              Products
            </Link>
            <span>/</span>
            <span className="text-[#111111] font-medium">{product.name}</span>
          </nav>

          <Link
            href="/showcase/products"
            className="inline-flex items-center gap-1.5 font-medium text-[#333333] hover:text-[#FF7700] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Products
          </Link>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div
              ref={stageRef}
              onPointerMove={handleStagePointerMove}
              onPointerLeave={handleStagePointerLeave}
              data-cursor="Inspect"
              className="relative bg-[#EFECE6] border border-black/5 rounded-sm h-[320px] sm:h-[460px] flex items-center justify-center p-6 sm:p-10 overflow-hidden"
            >
              <span className="absolute top-4 left-4 px-2.5 py-1 rounded-full bg-white/85 border border-black/10 text-[10px] font-semibold uppercase tracking-wider text-[#333333]">
                {product.category} Series • Move Cursor to Tilt
              </span>

              <div
                style={{
                  transform: stageTransform,
                  transition: tilt.active
                    ? 'transform 90ms ease-out'
                    : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="w-full h-full flex items-center justify-center will-change-transform mix-blend-multiply"
              >
                <Image
                  key={activeSwatch.image}
                  src={activeSwatch.image}
                  alt={`${product.name} in ${activeSwatch.name}`}
                  width={760}
                  height={520}
                  preload
                  quality={85}
                  className="max-h-full w-auto object-contain brightness-[1.05] contrast-[1.05]"
                />
              </div>

              <div className="hidden sm:flex items-center gap-1.5 absolute bottom-4 right-4 px-3 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-black/10 text-[11px] font-medium text-[#111111]">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: activeSwatch.hex }}
                />
                <span>{activeSwatch.name}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {product.swatches.map((swatch, idx) => {
                const isSelected = idx === activeSwatchIdx;
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectSwatch(product.id, idx)}
                    className={`p-2 rounded-sm border text-left transition cursor-pointer flex items-center gap-2.5 bg-[#EFECE6]/70 hover:bg-[#EFECE6] ${
                      isSelected ? 'border-black ring-1 ring-black' : 'border-black/10'
                    }`}
                  >
                    <div className="w-12 h-10 bg-[#EFECE6] rounded-xs flex items-center justify-center shrink-0 overflow-hidden p-1">
                      <Image
                        src={swatch.image}
                        alt={swatch.name}
                        width={64}
                        height={48}
                        quality={75}
                        className="max-h-full w-auto object-contain mix-blend-multiply brightness-[1.05] contrast-[1.05]"
                      />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block mb-0.5"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <div className="text-[11px] font-medium text-[#111111] truncate">
                        {swatch.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-8">
            <div className="space-y-2 border-b border-black/10 pb-5">
              <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-widest text-[#FF7700] font-semibold">
                <span>D&apos;furn Atelier • {product.category}</span>
                <span>{product.leadTime}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#111111] leading-tight">
                {product.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#555555] leading-relaxed">{product.tagline}</p>
              <div className="pt-2 flex items-baseline justify-between">
                <span className="text-2xl font-semibold text-[#111111]">{product.priceLabel}</span>
                <span className="text-[11px] text-[#666666]">{product.warranty}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111111]">Selected Finish</span>
                <span className="text-[#555555]">{activeSwatch.name}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {product.swatches.map((swatch, idx) => {
                  const isSelected = idx === activeSwatchIdx;
                  return (
                    <button
                      key={swatch.name}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectSwatch(product.id, idx)}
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

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => addToBag(product, activeSwatch.name)}
                className="w-full py-3.5 rounded-full bg-[#111111] hover:bg-[#FF7700] text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Quote Bag — {activeSwatch.name}
              </button>

              <button
                type="button"
                onClick={() => openCustomize(product.id)}
                className="w-full py-3 rounded-full bg-white hover:bg-[#F4F3ED] border border-black/15 text-[#111111] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Open Quick Finish Modal
              </button>
            </div>

            <div className="bg-white/90 border border-black/10 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                <ShieldCheck className="w-4 h-4 text-[#FF7700]" />
                <span>Structural &amp; Weather Assurance</span>
              </div>
              <p className="text-[11px] text-[#555555]">{product.weatherRating}</p>
              <ul className="space-y-2 pt-1">
                {product.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-[#333333]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#FF7700] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Ditre Italia Hairline Technical Specifications Table */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 border-t border-black/10 pt-10">
          <div className="lg:col-span-4 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#FF7700]">
              <Sparkles className="w-3.5 h-3.5" />
              Architectural Data Sheet
            </span>
            <h2 className="text-2xl font-medium tracking-tight text-[#111111]">
              Technical Specifications
            </h2>
            <p className="text-xs text-[#666666] leading-relaxed">
              Engineered for high-traffic residential living, coastal terraces, and hospitality
              specifications across India.
            </p>
          </div>

          <div className="lg:col-span-8">
            <dl className="divide-y divide-black/10 border-t border-b border-black/10 bg-white/65 px-5 rounded-sm">
              {product.specs.map((row) => (
                <div
                  key={row.label}
                  className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-xs"
                >
                  <dt className="sm:col-span-4 uppercase tracking-wider font-semibold text-[#666666]">
                    {row.label}
                  </dt>
                  <dd className="sm:col-span-8 font-medium text-[#111111]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Complementary Collection Pieces */}
        <section className="space-y-6 border-t border-black/10 pt-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-widest font-semibold text-[#FF7700]">
                Complete the Architecture
              </span>
              <h2 className="text-2xl font-medium tracking-tight text-[#111111]">
                Other Signature Pieces
              </h2>
            </div>
            <Link
              href="/showcase/products"
              className="text-xs font-semibold text-[#111111] hover:text-[#FF7700] transition"
            >
              View All ({SHOWCASE_PRODUCTS.length}) →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {relatedProducts.map((rel) => (
              <ShowcaseProductCard
                key={rel.id}
                product={rel}
                selectedSwatchIndex={selectedSwatches[rel.id] ?? 0}
                onSelectSwatch={selectSwatch}
                onOpenCustomize={(p) => openCustomize(p.id)}
                onAddToBag={addToBag}
              />
            ))}
          </div>
        </section>
      </main>

      <FloatingFooterSection />
    </div>
  );
}
