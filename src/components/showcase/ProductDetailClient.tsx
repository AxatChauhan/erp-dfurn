'use client';

import React, { useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ShieldCheck,
  SlidersHorizontal,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  SHOWCASE_PRODUCTS,
  type ShowcaseProduct,
} from './showcaseData';
import { computeQuoteBreakdown } from './quotePricing';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { FloatingFooterSection } from './FloatingFooterSection';
import { useShowcase } from './ShowcaseContext';
import { StageCraftOverlay } from './StageCraftOverlay';
import {
  CrossfadeProductImage,
  MorphIcon,
  RollingNumber,
  computeClampedOriginVars,
  usePulseConfirm,
} from './ShowcaseMicroUI';
import { getCategorySlugByName } from './showcaseCategories';

export interface ProductDetailClientProps {
  product: ShowcaseProduct;
}

/**
 * Editorial Product Detail & Configurator Page (/showcase/products/[id]) using
 * StageCraftOverlay, smooth finish crossfades, rolling prices, origin-anchored
 * transitions, mobile sticky action bar, and recently viewed persistence.
 */
export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    openCustomize,
    recentlyViewedIds,
    trackProductView,
    navOrigin,
    captureNavOrigin,
  } = useShowcase();

  const { confirmed, triggerConfirm } = usePulseConfirm(1050);

  useEffect(() => {
    trackProductView(product.id);
  }, [product.id, trackProductView]);

  const entryStyle = useMemo(() => {
    if (!navOrigin) return undefined;
    const vp =
      typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : { width: 1280, height: 720 };
    return computeClampedOriginVars(navOrigin, vp, 'page') as React.CSSProperties;
  }, [navOrigin]);

  const activeSwatchIdx = selectedSwatches[product.id] ?? 0;
  const activeSwatch = product.swatches[activeSwatchIdx] ?? product.swatches[0];
  const isPngCutout = activeSwatch.image.toLowerCase().endsWith('.png');
  const displayScale = product.photoScale ?? 1;
  const activeAspect = activeSwatch.aspect ?? product.imageAspect ?? 1.6;
  const activeCallouts = activeSwatch.callouts ?? product.callouts;
  const categorySlug = getCategorySlugByName(product.collectionCategory);

  const priceBreakdown = useMemo(
    () =>
      computeQuoteBreakdown([
        { numericPrice: product.numericPrice, quantity: 1 },
      ]),
    [product.numericPrice]
  );

  const relatedProducts = SHOWCASE_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 3);

  const recentlyViewedOthers = useMemo(() => {
    const byId = new Map(SHOWCASE_PRODUCTS.map((p) => [p.id, p]));
    return recentlyViewedIds
      .filter((id) => id !== product.id)
      .map((id) => byId.get(id))
      .filter((p): p is ShowcaseProduct => Boolean(p));
  }, [recentlyViewedIds, product.id]);

  const handleAdd = () => {
    addToBag(product, activeSwatch.name);
    triggerConfirm();
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1c1b19] overflow-x-clip">
      <ShowcaseNavbar variant="solid" />

      <main
        style={entryStyle}
        className={`max-w-7xl mx-auto px-5 sm:px-10 pt-6 pb-24 lg:pb-16 space-y-16 ${
          navOrigin ? 'df-origin-page-enter' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgb(28_27_25_/_0.10)] pb-4 text-xs">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[#67645d]">
            <Link
              href="/showcase"
              prefetch={true}
              onClick={(e) => captureNavOrigin(e.currentTarget)}
              className="hover:text-[#FF7700] transition"
            >
              Showcase
            </Link>
            <span>/</span>
            <Link
              href="/showcase/products"
              prefetch={true}
              onClick={(e) => captureNavOrigin(e.currentTarget)}
              className="hover:text-[#FF7700] transition"
            >
              Products
            </Link>
            <span>/</span>
            {product.collectionCategory && (
              <>
                <Link
                  href={`/showcase/categories/${categorySlug}`}
                  prefetch={true}
                  onClick={(e) => captureNavOrigin(e.currentTarget)}
                  className="hover:text-[#FF7700] transition"
                >
                  {product.collectionCategory}
                </Link>
                <span>/</span>
              </>
            )}
            <span className="text-[#1c1b19] font-medium">{product.name}</span>
          </nav>

          <Link
            href="/showcase/products"
            prefetch={true}
            onClick={(e) => captureNavOrigin(e.currentTarget)}
            className="inline-flex items-center gap-1.5 font-medium text-[#46443f] hover:text-[#FF7700] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
            All Products ({SHOWCASE_PRODUCTS.length})
          </Link>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div
              data-cursor="Inspect"
              className="df-stage df-photo relative border border-[rgb(28_27_25_/_0.07)] bg-[#f2f0eb] w-full rounded-[16px]"
              style={{ '--ps': displayScale } as React.CSSProperties}
            >
              <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 border border-[rgb(28_27_25_/_0.10)] text-[10px] font-semibold uppercase tracking-wider text-[#46443f] whitespace-nowrap">
                <span>{product.collectionCategory ?? product.category}</span>
                <span className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline">
                  · Hover to inspect joinery
                </span>
              </span>

              <span className="df-fshad" aria-hidden="true" />
              <CrossfadeProductImage
                src={activeSwatch.image}
                alt={`${product.name} in ${activeSwatch.name}`}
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

              <div className="hidden sm:flex items-center gap-1.5 absolute bottom-4 right-4 z-10 px-3 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-[rgb(28_27_25_/_0.10)] text-[11px] font-medium text-[#1c1b19] pointer-events-none">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[rgb(28_27_25_/_0.20)] transition-colors duration-200"
                  style={{ backgroundColor: activeSwatch.hex }}
                />
                <span key={activeSwatch.name} className="df-finish-swap">
                  {activeSwatch.name}
                </span>
              </div>
            </div>

            {/* Concentric radii: outer p-2 (8px) rounded-[16px] -> inner rounded-[8px] */}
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
                    className={`p-2 rounded-[16px] border text-left transition-all duration-200 cursor-pointer flex items-center gap-2.5 bg-[#f2f0eb]/80 hover:bg-[#faf9f6] ${
                      isSelected
                        ? 'border-[#1c1b19] ring-1 ring-[#1c1b19]'
                        : 'border-[rgb(28_27_25_/_0.10)]'
                    }`}
                  >
                    <div className="w-12 h-10 bg-[#f2f0eb] rounded-[8px] flex items-center justify-center shrink-0 overflow-hidden p-1">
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
            <div className="space-y-2 border-b border-[rgb(28_27_25_/_0.10)] pb-5">
              <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-widest text-[#FF7700] font-semibold">
                <span>D&apos;furn Atelier · {product.collectionCategory ?? product.category}</span>
                <span>{product.leadTime}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#1c1b19] leading-tight">
                {product.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#46443f] leading-relaxed">{product.tagline}</p>

              {/* Upfront Total Price Breakdown + Rolling Numbers */}
              <div className="pt-2 space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-semibold text-[#1c1b19] tabular-nums">
                    {product.numericPrice > 0 ? (
                      <RollingNumber value={product.numericPrice} format="inr" prefix="From " />
                    ) : (
                      product.priceLabel
                    )}
                  </span>
                  <span className="text-[11px] text-[#67645d]">{product.warranty}</span>
                </div>
                {priceBreakdown.subtotal > 0 && (
                  <div className="rounded-[12px] bg-white/85 border border-[rgb(28_27_25_/_0.08)] px-3 py-2 text-[11px] text-[#46443f] flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span>
                      Delivery:{' '}
                      <strong className="text-[#1c1b19]">
                        {priceBreakdown.deliveryFee === 0 ? (
                          'Free'
                        ) : (
                          <RollingNumber value={priceBreakdown.deliveryFee} format="inr" />
                        )}
                      </strong>{' '}
                      · 18% GST:{' '}
                      <strong className="text-[#1c1b19]">
                        <RollingNumber value={priceBreakdown.gstAmount} format="inr" />
                      </strong>
                    </span>
                    <span className="font-semibold text-[#1c1b19] tabular-nums">
                      Est. Total: <RollingNumber value={priceBreakdown.grandTotal} format="inr" />
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1c1b19]">Selected Finish</span>
                <span key={activeSwatch.name} className="df-finish-swap text-[#46443f]">
                  {activeSwatch.name}
                </span>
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
                      className={`px-3 py-1.5 rounded-full border text-xs flex items-center gap-2 transition-all duration-200 cursor-pointer ${
                        isSelected
                          ? 'border-[#1c1b19] bg-[#1c1b19] text-white'
                          : 'border-[rgb(28_27_25_/_0.14)] bg-white text-[#46443f] hover:border-black/40'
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
                onClick={handleAdd}
                className={`w-full py-3.5 rounded-full text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-md ${
                  confirmed
                    ? 'bg-[#27AE60] df-pulse-confirm'
                    : 'bg-[#1c1b19] hover:bg-[#FF7700]'
                }`}
              >
                <MorphIcon
                  swapped={confirmed}
                  className="w-4 h-4"
                  primary={<ShoppingBag className="w-4 h-4" strokeWidth={1.6} />}
                  secondary={<Check className="w-4 h-4" strokeWidth={2} />}
                />
                <span>
                  {confirmed
                    ? `Added ${product.name} to Bag`
                    : `Add to Quote Bag · ${activeSwatch.name}`}
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => openCustomize(product.id, e.currentTarget)}
                className="w-full py-3 rounded-full bg-white hover:bg-[#f2f0eb] border border-[rgb(28_27_25_/_0.14)] text-[#1c1b19] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />
                Open Quick Finish Modal
              </button>
            </div>

            <div className="bg-white/90 border border-[rgb(28_27_25_/_0.10)] rounded-[14px] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1b19]">
                <ShieldCheck className="w-4 h-4 text-[#FF7700]" strokeWidth={1.6} />
                <span>Structural &amp; Weather Assurance</span>
              </div>
              <p className="text-[11px] text-[#46443f]">{product.weatherRating}</p>
              <ul className="space-y-2 pt-1">
                {product.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-[#46443f]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#FF7700] shrink-0 mt-0.5" strokeWidth={1.6} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 border-t border-[rgb(28_27_25_/_0.10)] pt-10">
          <div className="lg:col-span-4 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#FF7700]">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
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
            <dl className="divide-y divide-[rgb(28_27_25_/_0.10)] border-t border-b border-[rgb(28_27_25_/_0.10)] bg-white/65 px-5 rounded-[14px]">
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

        {recentlyViewedOthers.length > 0 && (
          <section className="space-y-4 border-t border-[rgb(28_27_25_/_0.10)] pt-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#46443f]">
              <Clock className="w-4 h-4 text-[#FF7700]" strokeWidth={1.6} />
              <span>Recently Viewed</span>
            </div>
            <div className="df-mask-x -mx-4 px-4 overflow-x-auto">
              <div className="flex items-center gap-3 w-max pb-1">
                {recentlyViewedOthers.map((item) => {
                  const thumb = item.swatches[selectedSwatches[item.id] ?? 0]?.image ?? item.image;
                  const isPng = thumb.toLowerCase().endsWith('.png');
                  return (
                    <Link
                      key={`pdp-recent-${item.id}`}
                      href={`/showcase/products/${item.id}`}
                      prefetch={true}
                      onClick={(e) => captureNavOrigin(e.currentTarget, item.id)}
                      className="flex items-center gap-2.5 p-1.5 pr-4 rounded-full bg-white/60 hover:bg-white transition shrink-0"
                    >
                      <div className="w-11 h-11 rounded-full bg-[#f2f0eb]/70 flex items-center justify-center p-1 overflow-hidden">
                        <Image
                          src={thumb}
                          alt={item.name}
                          width={44}
                          height={44}
                          className={`max-h-full w-auto object-contain ${
                            isPng ? 'mix-blend-multiply' : ''
                          }`}
                        />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-[#1c1b19] max-w-[150px] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#67645d] tabular-nums">
                          {item.priceLabel}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <section className="space-y-6 border-t border-[rgb(28_27_25_/_0.10)] pt-10">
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
              prefetch={true}
              onClick={(e) => captureNavOrigin(e.currentTarget)}
              className="text-xs font-semibold text-[#1c1b19] hover:text-[#FF7700] transition"
            >
              View All ({SHOWCASE_PRODUCTS.length}) →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-8">
            {relatedProducts.map((rel, idx) => (
              <ShowcaseProductCard
                key={rel.id}
                product={rel}
                staggerIndex={idx}
                selectedSwatchIndex={selectedSwatches[rel.id] ?? 0}
                onSelectSwatch={selectSwatch}
                onOpenCustomize={(p, el) => openCustomize(p.id, el)}
                onAddToBag={addToBag}
                onNavigate={captureNavOrigin}
              />
            ))}
          </div>
        </section>
      </main>

      {/* Mobile Sticky Action Bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 backdrop-blur-md border-t border-[rgb(28_27_25_/_0.10)] px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(28_27_25_/_0.08)]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1c1b19] truncate">{product.name}</div>
            <div className="text-[11px] text-[#67645d] tabular-nums truncate">
              {priceBreakdown.grandTotal > 0 ? (
                <>
                  <RollingNumber value={priceBreakdown.grandTotal} format="inr" /> incl. GST
                </>
              ) : (
                product.priceLabel
              )}{' '}
              ·{' '}
              <span key={activeSwatch.name} className="df-finish-swap">
                {activeSwatch.name}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAdd}
            className={`min-h-[42px] px-4 py-2 rounded-full text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
              confirmed ? 'bg-[#27AE60] df-pulse-confirm' : 'bg-[#FF7700] hover:bg-[#e86c00]'
            }`}
          >
            <MorphIcon
              swapped={confirmed}
              className="w-3.5 h-3.5"
              primary={<ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.7} />}
              secondary={<Check className="w-3.5 h-3.5" strokeWidth={2} />}
            />
            <span>{confirmed ? 'Added' : 'Add to Bag'}</span>
          </button>
        </div>
      </div>

      <FloatingFooterSection />
    </div>
  );
}
