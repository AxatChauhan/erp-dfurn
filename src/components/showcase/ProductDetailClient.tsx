'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown, Info } from 'lucide-react';
import { D2C_PRODUCTS, type D2CProduct } from './d2cCatalogEnrichment';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { InfiniteLoopShell } from './InfiniteLoopShell';
import { CrossfadeProductImage } from './ShowcaseMicroUI';
import { StageCraftOverlay } from './StageCraftOverlay';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

export function ProductDetailClient({ product }: { product: D2CProduct }) {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    saveSwatchSample,
    navigateWithOrigin,
    openBag,
  } = useShowcase();

  const activeIdx = selectedSwatches[product.id] ?? 0;
  const activeFabric = product.fabricGallery[activeIdx] ?? product.fabricGallery[0];
  const isPngCutout = (activeFabric.image || product.image).toLowerCase().endsWith('.png');
  const [stageMode, setStageMode] = useState<'product' | 'fabric'>('product');
  const [openAccordion, setOpenAccordion] = useState<string | null>('dimensions');

  const pairsWellWith = useMemo(() => {
    const ids = product.pairsWithIds ?? [];
    const matched = ids
      .map((id) => D2C_PRODUCTS.find((p) => p.id === id))
      .filter((p): p is D2CProduct => Boolean(p && p.id !== product.id));
    if (matched.length > 0) return matched;
    return D2C_PRODUCTS.filter((p) => p.id !== product.id && p.rangeSlug !== product.rangeSlug).slice(0, 2);
  }, [product]);

  const topMirror = (
    <div className="grid grid-cols-3 h-[56svh] gap-1 bg-white">
      <div className="relative bg-[#f7f6f4]">
        <Image src={product.image} alt="" fill sizes="33vw" className="object-contain p-8 df-ph-multiply" />
      </div>
      <div className="relative bg-[#eeece8]">
        <Image src={product.lifestyleImage} alt="" fill sizes="33vw" className="object-cover" />
      </div>
      <div className="relative bg-[#eeece8]">
        <Image src={product.swatchMacroImage} alt="" fill sizes="33vw" className="object-cover" />
      </div>
    </div>
  );

  const accordions = [
    {
      id: 'dimensions',
      title: 'Dimensions',
      body: `${product.dimensions}. Custom room-specific sizing is available on request.`,
    },
    {
      id: 'materials',
      title: 'Materials & care',
      body: `${product.materials}. Wipe frames with a damp soft cloth; brush woven surfaces gently.`,
    },
    {
      id: 'warranty',
      title: 'Warranty & lead time',
      body: `${product.warranty} · Typical dispatch in ${product.leadTime}.`,
    },
    {
      id: 'delivery',
      title: 'Delivery',
      body: `Complimentary pan-India white-glove delivery on orders above ₹50,000 (₹2,500 standard below).`,
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <InfiniteLoopShell topBand={topMirror} footer={<D2cFooter />}>
        <div className="pt-16">
          {/* Top 3-Column Full-Bleed Photo Strip */}
          <section
            aria-label={`${product.name} gallery`}
            className="flex overflow-x-auto snap-x snap-mandatory md:grid md:grid-cols-3 gap-1 bg-white df-no-scrollbar"
          >
            <div className="relative min-w-[88vw] md:min-w-0 snap-start aspect-[4/4.6] md:aspect-auto md:h-[68svh] bg-[#f7f6f4] overflow-hidden">
              <CrossfadeProductImage
                src={activeFabric.image || product.image}
                alt={`${product.name} in ${activeFabric.name}`}
                fill
                preload
                sizes="(min-width: 768px) 34vw, 88vw"
                className={`object-contain p-8 sm:p-12 ${isPngCutout ? 'df-ph-multiply' : ''}`}
              />
            </div>
            <div className="relative min-w-[88vw] md:min-w-0 snap-start aspect-[4/4.6] md:aspect-auto md:h-[68svh] bg-[#eeece8] overflow-hidden">
              <Image
                src={product.lifestyleImage}
                alt={`${product.name} styled in a room`}
                fill
                priority
                sizes="(min-width: 768px) 34vw, 88vw"
                className="object-cover"
              />
            </div>
            <div className="relative min-w-[88vw] md:min-w-0 snap-start aspect-[4/4.6] md:aspect-auto md:h-[68svh] bg-[#eeece8] overflow-hidden">
              <Image
                src={activeFabric.macroImage || product.swatchMacroImage}
                alt={`${activeFabric.name} weave detail`}
                fill
                sizes="(min-width: 768px) 34vw, 88vw"
                className="object-cover"
              />
            </div>
          </section>

          {/* Sticky Purchase Bar (tracks navbar hide/show flush via --d2c-nav-h) */}
          <div
            data-testid="d2c-pdp-sticky-bar"
            className="sticky top-[var(--d2c-nav-h,64px)] transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 bg-white/96 backdrop-blur-md border-y border-[#e6e3dd] px-5 sm:px-8 lg:px-12"
          >
            <div className="max-w-[1440px] mx-auto h-16 sm:h-[72px] flex items-center justify-between gap-4">
              <h1
                tabIndex={-1}
                data-d2c-page-heading="true"
                className="text-[18px] sm:text-[22px] font-medium tracking-[-0.025em] truncate focus:outline-none"
              >
                {product.name}
              </h1>

              {/* Center swatch quick-select */}
              <div className="hidden md:flex items-center gap-2.5 text-[13px] text-[#141311]">
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-sm border border-black/15 shrink-0"
                  style={{ backgroundColor: activeFabric.hex }}
                />
                <label htmlFor="d2c-pdp-swatch-select" className="sr-only">
                  Select material finish
                </label>
                <div className="relative">
                  <select
                    id="d2c-pdp-swatch-select"
                    value={activeIdx}
                    onChange={(e) => selectSwatch(product.id, Number(e.target.value))}
                    className="appearance-none bg-transparent pr-6 py-1 text-[13px] cursor-pointer focus:outline-none"
                  >
                    {product.fabricGallery.map((f, idx) => (
                      <option key={f.name} value={idx}>
                        {f.family} · {f.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[#726d64]" aria-hidden="true" />
                </div>
              </div>

              <button
                type="button"
                data-testid="d2c-pdp-add-to-cart"
                onClick={(e) => {
                  addToBag(product, activeFabric.name);
                  openBag(e.currentTarget);
                }}
                className="h-11 sm:h-12 px-6 sm:px-9 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] sm:text-[13px] font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors shrink-0 whitespace-nowrap"
              >
                Add to cart · <CountUpPrice value={product.numericPrice} tone="light" />
              </button>
            </div>
          </div>

          {/* Lower 3-Column Lujo PDP Body + StageCraftOverlay joinery callouts */}
          <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left column */}
            <div className="lg:col-span-3 space-y-8">
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                  {product.rangeLabel} · {product.materialFamily}
                </p>
                <p className="text-[15px] leading-relaxed text-[#4b4842]">{product.tagline}</p>
                <p className="text-[22px] font-semibold tracking-[-0.02em]">
                  <CountUpPrice value={product.numericPrice} />
                </p>
                <ul className="space-y-2 text-[14px] text-[#4b4842] list-disc pl-4 marker:text-[#FF7700]">
                  {product.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="text-[13px] text-[#726d64] pt-1">{product.dimensions}</p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#e6e3dd]">
                <p className="text-[14px] font-medium">Pairs well with</p>
                <div className="space-y-2.5">
                  {pairsWellWith.map((item) => (
                    <Link
                      key={item.id}
                      href={`/showcase/products/${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateWithOrigin(`/showcase/products/${item.id}`, e.currentTarget, item.id);
                      }}
                      className="flex items-center gap-3.5 p-2.5 bg-[#f7f6f4] hover:bg-[#eeece8] transition-colors"
                    >
                      <div className="relative w-14 h-14 shrink-0 bg-white">
                        <Image src={item.image} alt={item.name} fill sizes="56px" className="object-contain p-1.5 df-ph-multiply" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">{item.name}</p>
                        <CountUpPrice value={item.numericPrice} className="text-[12px]" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Center column: PRODUCT (with StageCraftOverlay + Crossfade) / FABRIC toggle */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/4.8] w-full bg-[#f7f6f4] overflow-hidden">
                <div className="absolute top-4 left-4 z-30 inline-flex items-center bg-white p-0.5 rounded-sm border border-[#e6e3dd] shadow-xs">
                  <button
                    type="button"
                    data-testid="d2c-pdp-toggle-product"
                    aria-pressed={stageMode === 'product'}
                    onClick={() => setStageMode('product')}
                    className={`px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
                      stageMode === 'product'
                        ? 'bg-[#FF7700] text-white font-medium'
                        : 'text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    Product
                  </button>
                  <button
                    type="button"
                    data-testid="d2c-pdp-toggle-fabric"
                    aria-pressed={stageMode === 'fabric'}
                    onClick={() => setStageMode('fabric')}
                    className={`px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
                      stageMode === 'fabric'
                        ? 'bg-[#FF7700] text-white font-medium'
                        : 'text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    Fabric
                  </button>
                </div>

                <div
                  className={`absolute inset-0 transition-opacity duration-300 ${
                    stageMode === 'product' ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <CrossfadeProductImage
                    src={activeFabric.image || product.image}
                    alt={`${product.name} in ${activeFabric.name}`}
                    fill
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    className={`object-contain p-10 ${isPngCutout ? 'df-ph-multiply' : ''}`}
                  />
                  {product.callouts.length > 0 ? (
                    <StageCraftOverlay
                      title={product.name}
                      callouts={product.callouts}
                      sketchSrc={product.sketchSrc}
                      imageAspect={product.imageAspect ?? 1.4}
                      scale={product.photoScale ?? 1}
                    />
                  ) : null}
                </div>

                <Image
                  src={activeFabric.macroImage || product.swatchMacroImage}
                  alt={`${activeFabric.name} macro texture`}
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className={`object-cover transition-opacity duration-300 ${
                    stageMode === 'fabric' ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
              </div>
            </div>

            {/* Right column: material family swatch matrix + sample request + accordions */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-[#f7f6f4] p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#e6e3dd] pb-2.5">
                  <span className="text-[13px] font-semibold underline underline-offset-[11px] decoration-2 decoration-[#FF7700]">
                    {product.materialFamily}
                  </span>
                  <span title="All materials are crafted to order" className="text-[#726d64]">
                    <Info className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2" role="group" aria-label="Color and weave swatches">
                  {product.fabricGallery.map((sw, idx) => {
                    const selected = idx === activeIdx;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Select ${sw.name}`}
                        aria-pressed={selected}
                        onClick={() => selectSwatch(product.id, idx)}
                        className={`relative aspect-square overflow-hidden cursor-pointer border transition-transform ${
                          selected ? 'border-[#FF7700] ring-2 ring-[#FF7700] ring-offset-1' : 'border-black/10 hover:scale-[1.03]'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      >
                        {selected ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center"
                          >
                            <span className="w-3.5 h-3.5 rounded-full bg-white ring-1 ring-[#141311]/75 shadow-sm" />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  <p className="text-[13px] text-[#141311]">
                    <CipherText
                      text={activeFabric.name}
                      triggerKey={`${product.id}-${activeIdx}`}
                      durationMs={220}
                    />
                  </p>
                  <button
                    type="button"
                    data-testid="d2c-request-sample"
                    onClick={() =>
                      saveSwatchSample({
                        productId: product.id,
                        productName: product.name,
                        swatchName: activeFabric.name,
                        hex: activeFabric.hex,
                        macroImage: activeFabric.macroImage,
                      })
                    }
                    className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#FF7700] hover:text-[#141311] cursor-pointer transition-colors"
                  >
                    Request a sample &gt;
                  </button>
                </div>
              </div>

              {/* Specs accordions */}
              <div className="border-t border-[#e6e3dd] divide-y divide-[#e6e3dd]">
                {accordions.map((acc) => {
                  const isOpen = openAccordion === acc.id;
                  return (
                    <div key={acc.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenAccordion(isOpen ? null : acc.id)}
                        className="w-full py-4 flex items-center justify-between text-[14px] text-[#141311] hover:text-[#FF7700] cursor-pointer transition-colors"
                      >
                        <span>{acc.title}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#726d64] transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#FF7700]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen ? (
                        <p className="pb-4 text-[13px] leading-relaxed text-[#4b4842]">{acc.body}</p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </InfiniteLoopShell>
    </div>
  );
}
