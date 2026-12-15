'use client';

import React from 'react';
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
import { StageCraftOverlay } from './StageCraftOverlay';

export interface ProductDetailClientProps {
  product: ShowcaseProduct;
}

/**
 * Editorial Product Detail & Configurator Page (/showcase/products/[id]) using
 * StageCraftOverlay (pin-pointed hairline joinery callouts + Drafting wipe) over
 * the unified 16:10 ground-shadow stage.
 */
export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const { selectedSwatches, selectSwatch, addToBag, openCustomize } = useShowcase();
  const activeSwatchIdx = selectedSwatches[product.id] ?? 0;
  const activeSwatch = product.swatches[activeSwatchIdx] ?? product.swatches[0];
  const isPngCutout = activeSwatch.image.toLowerCase().endsWith('.png');
  const displayScale = product.photoScale ?? 1;
  const activeAspect = activeSwatch.aspect ?? product.imageAspect ?? 1.6;
  const activeCallouts = activeSwatch.callouts ?? product.callouts;

  const relatedProducts = SHOWCASE_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 3);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1c1b19] overflow-x-clip">
      <ShowcaseNavbar variant="solid" />

      <main className="max-w-7xl mx-auto px-5 sm:px-10 pt-6 pb-16 space-y-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-4 text-xs">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[#67645d]">
            <Link href="/showcase" className="hover:text-[#FF7700] transition">
              Showcase
            </Link>
            <span>/</span>
            <Link href="/showcase/products" className="hover:text-[#FF7700] transition">
              Products
            </Link>
            <span>/</span>
            <span className="text-[#1c1b19] font-medium">{product.name}</span>
          </nav>

          <Link
            href="/showcase/products"
            className="inline-flex items-center gap-1.5 font-medium text-[#46443f] hover:text-[#FF7700] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Products ({SHOWCASE_PRODUCTS.length})
          </Link>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div
              data-cursor="Inspect"
              className="df-stage df-photo relative border border-black/5 bg-[#f2f0eb] w-full"
              style={{ '--ps': displayScale } as React.CSSProperties}
            >
              <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 border border-black/10 text-[10px] font-semibold uppercase tracking-wider text-[#46443f] whitespace-nowrap">
                <span>{product.collectionCategory ?? product.category}</span>
                <span className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline">
                  · Hover to inspect joinery
                </span>
              </span>

              <span className="df-fshad" aria-hidden="true" />
              <Image
                key={activeSwatch.image}
                src={activeSwatch.image}
                alt={`${product.name} in ${activeSwatch.name}`}
                fill
                preload
                quality={85}
                sizes="(max-width: 1024px) 100vw, 58vw"
                className={`df-ph ${isPngCutout ? 'df-ph-multiply' : ''}`}
              />

              {/* Exact hairline callouts + Drafting Line -> Cutout Wipe overlay */}
              <StageCraftOverlay
                layout="contain"
                imageAspect={activeAspect}
                title={product.name}
                callouts={activeCallouts}
                sketchSrc={product.sketchSrc}
                scale={displayScale}
              />

              <div className="hidden sm:flex items-center gap-1.5 absolute bottom-4 right-4 z-10 px-3 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-black/10 text-[11px] font-medium text-[#1c1b19] pointer-events-none">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: activeSwatch.hex }}
                />
                <span>{activeSwatch.name}</span>
              </div>
            </div>

            <div
              role="group"
              aria-label={`Variant studio previews for ${product.name}`}
              className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
            >
              {product.swatches.slice(0, 8).map((swatch, idx) => {
                const isSelected = idx === activeSwatchIdx;
                const swatchPng = swatch.image.toLowerCase().endsWith('.png');
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectSwatch(product.id, idx)}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 bg-[#f2f0eb]/80 hover:bg-[#faf9f6] ${
                      isSelected ? 'border-[#1c1b19] ring-1 ring-[#1c1b19]' : 'border-black/10'
                    }`}
                  >
                    <div className="w-12 h-10 bg-[#f2f0eb] rounded-lg flex items-center justify-center shrink-0 overflow-hidden p-1">
                      <Image
                        src={swatch.image}
                        alt=""
                        width={64}
                        height={48}
                        quality={75}
                        className={`max-h-full w-auto object-contain ${
                          swatchPng ? 'mix-blend-multiply brightness-[1.05] contrast-[1.05]' : ''
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block mb-0.5"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <div className="text-[11px] font-medium text-[#1c1b19] truncate">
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
                <span>D&apos;furn Atelier · {product.collectionCategory ?? product.category}</span>
                <span>{product.leadTime}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#1c1b19] leading-tight">
                {product.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#46443f] leading-relaxed">{product.tagline}</p>
              <div className="pt-2 flex items-baseline justify-between">
                <span className="text-2xl font-semibold text-[#1c1b19]">{product.priceLabel}</span>
                <span className="text-[11px] text-[#67645d]">{product.warranty}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1c1b19]">Selected Finish</span>
                <span className="text-[#46443f]">{activeSwatch.name}</span>
              </div>

              <div
                role="group"
                aria-label={`Select finish for ${product.name}`}
                className="flex flex-wrap gap-2"
              >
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
                          ? 'border-[#1c1b19] bg-[#1c1b19] text-white'
                          : 'border-black/15 bg-white text-[#46443f] hover:border-black/40'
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
                className="w-full py-3.5 rounded-full bg-[#1c1b19] hover:bg-[#FF7700] text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Quote Bag · {activeSwatch.name}
              </button>

              <button
                type="button"
                onClick={() => openCustomize(product.id)}
                className="w-full py-3 rounded-full bg-white hover:bg-[#f2f0eb] border border-black/15 text-[#1c1b19] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Open Quick Finish Modal
              </button>
            </div>

            <div className="bg-white/90 border border-black/10 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1b19]">
                <ShieldCheck className="w-4 h-4 text-[#FF7700]" />
                <span>Structural &amp; Weather Assurance</span>
              </div>
              <p className="text-[11px] text-[#46443f]">{product.weatherRating}</p>
              <ul className="space-y-2 pt-1">
                {product.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-[#46443f]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#FF7700] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 border-t border-black/10 pt-10">
          <div className="lg:col-span-4 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#FF7700]">
              <Sparkles className="w-3.5 h-3.5" />
              Architectural Data Sheet
            </span>
            <h2 className="text-2xl font-medium tracking-tight text-[#1c1b19]">
              Technical Specifications
            </h2>
            <p className="text-xs text-[#67645d] leading-relaxed">
              Engineered for high-traffic residential living, coastal terraces, and hospitality
              specifications across India.
            </p>
          </div>

          <div className="lg:col-span-8">
            <dl className="divide-y divide-black/10 border-t border-b border-black/10 bg-white/65 px-5 rounded-xl">
              {product.specs.map((row) => (
                <div
                  key={row.label}
                  className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-xs"
                >
                  <dt className="sm:col-span-4 uppercase tracking-wider font-semibold text-[#67645d]">
                    {row.label}
                  </dt>
                  <dd className="sm:col-span-8 font-medium text-[#1c1b19]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="space-y-6 border-t border-black/10 pt-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-widest font-semibold text-[#FF7700]">
                Complete the Architecture
              </span>
              <h2 className="text-2xl font-medium tracking-tight text-[#1c1b19]">
                Other Signature Pieces
              </h2>
            </div>
            <Link
              href="/showcase/products"
              className="text-xs font-semibold text-[#1c1b19] hover:text-[#FF7700] transition"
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
