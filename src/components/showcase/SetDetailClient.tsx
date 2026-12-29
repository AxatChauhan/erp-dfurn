'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, Plus, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import {
  getShowcaseSetsByCategory,
  type ResolvedShowcaseSet,
} from './showcaseSets';
import {
  FREE_DELIVERY_THRESHOLD_INR,
  STANDARD_DELIVERY_FEE_INR,
  formatInr,
} from './quotePricing';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseSetCard } from './ShowcaseSetCard';
import { LiveSetStage } from './LiveSetStage';
import { D2cFooter } from './D2cFooter';
import { StageCraftMobileCard, StageCraftOverlay, type JoineryCallout } from './StageCraftOverlay';
import {
  CrossfadeProductImage,
  MorphIcon,
  usePulseConfirm,
} from './ShowcaseMicroUI';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

export function SetDetailClient({ set }: { set: ResolvedShowcaseSet }) {
  const { addSetToBag, openBag, navigateWithOrigin, liveSets } = useShowcase();
  const { confirmed: addedPulse, triggerConfirm } = usePulseConfirm(950);

  const [swatchMap, setSwatchMap] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const p of set.resolvedPieces) {
      init[p.productId] = p.defaultSwatchIndex;
    }
    return init;
  });

  // 'hero' shows the interactive room photograph with pins; a productId focuses that piece cutout
  const [stageTarget, setStageTarget] = useState<'hero' | string>('hero');
  const [activePinId, setActivePinId] = useState<string | null>(
    set.resolvedPieces[0]?.productId ?? null
  );

  const hasCustomFinishes = set.resolvedPieces.some(
    (p) => (swatchMap[p.productId] ?? p.defaultSwatchIndex) !== p.defaultSwatchIndex
  );

  const handlePieceSwatchSelect = (productId: string, idx: number) => {
    setSwatchMap((prev) => ({ ...prev, [productId]: idx }));
    setActivePinId(productId);
  };

  const resetAllFinishes = () => {
    const reset: Record<string, number> = {};
    for (const p of set.resolvedPieces) {
      reset[p.productId] = p.defaultSwatchIndex;
    }
    setSwatchMap(reset);
  };

  const callouts: JoineryCallout[] = useMemo(
    () =>
      set.resolvedPieces.map((piece) => ({
        id: piece.productId,
        part: piece.roleLabel,
        detail: `${piece.product.name} · ${piece.product.priceLabel}`,
        x: piece.hotspot.x,
        y: piece.hotspot.y,
        dx: piece.hotspot.dx,
        dy: piece.hotspot.dy,
        productId: piece.productId,
        href: `/showcase/products/${piece.productId}`,
        actionLabel: 'View product',
        swatches: piece.product.swatches.slice(0, 6).map((sw) => ({
          name: sw.name,
          hex: sw.hex,
        })),
        selectedSwatchIndex: swatchMap[piece.productId] ?? piece.defaultSwatchIndex,
        onSelectSwatch: (idx: number) => handlePieceSwatchSelect(piece.productId, idx),
      })),
    [set.resolvedPieces, swatchMap]
  );

  const siblingSets = useMemo(() => {
    const source = liveSets.length > 0 ? liveSets : getShowcaseSetsByCategory(set.categorySlug);
    return source.filter((s) => s.categorySlug === set.categorySlug && s.slug !== set.slug);
  }, [liveSets, set.categorySlug, set.slug]);

  const focusedPiece =
    stageTarget !== 'hero'
      ? set.resolvedPieces.find((p) => p.productId === stageTarget) ?? null
      : null;

  const focusedSwatch = focusedPiece
    ? focusedPiece.product.swatches[
        swatchMap[focusedPiece.productId] ?? focusedPiece.defaultSwatchIndex
      ] ?? focusedPiece.product.swatches[0]
    : null;

  const activePinCallout = useMemo(
    () => callouts.find((c) => c.id === activePinId) ?? null,
    [callouts, activePinId]
  );

  const estimatedShippingInr =
    set.pricing.setPrice >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
  const estimatedOrderTotalInr = set.pricing.setPrice + estimatedShippingInr;

  const handleNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    id?: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigateWithOrigin(href, e.currentTarget, id);
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <main id="d2c-main-content" className="pt-20 sm:pt-28 pb-24 lg:pb-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10 sm:space-y-16">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-[12px] text-[#726d64]"
          >
            <Link
              href="/showcase"
              onClick={(e) => handleNav(e, '/showcase')}
              className="hover:text-[#FF7700] transition-colors"
            >
              Showcase
            </Link>
            <span>/</span>
            <Link
              href="/showcase/sets"
              onClick={(e) => handleNav(e, '/showcase/sets')}
              className="hover:text-[#FF7700] transition-colors"
            >
              Sets
            </Link>
            <span>/</span>
            <Link
              href={`/showcase/sets?category=${set.categorySlug}`}
              onClick={(e) => handleNav(e, `/showcase/sets?category=${set.categorySlug}`)}
              className="hover:text-[#FF7700] transition-colors"
            >
              {set.categoryTitle}
            </Link>
            <span>/</span>
            <span className="text-[#141311] font-medium">{set.name}</span>
          </nav>

          {/* Main 2-column Architectural Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left: Interactive Set Stage + Mobile Companion Readout Card + Finish Mixer + Switcher */}
            <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24 [@media(max-height:599px)]:static">
              <div className="sticky top-[var(--d2c-nav-h,64px)] [@media(max-height:599px)]:static lg:static z-30 lg:z-auto bg-white pb-1 lg:pb-0">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f7f6f4] border border-[#e6e3dd]">
                  {focusedPiece && focusedSwatch ? (
                    <div className="relative w-full h-full flex items-center justify-center p-6 sm:p-8">
                      <CrossfadeProductImage
                        src={focusedSwatch.image || focusedPiece.product.image}
                        alt={`${focusedPiece.product.name} in ${focusedSwatch.name}`}
                        fill
                        sizes="(min-width: 1024px) 58vw, 100vw"
                        className={`object-contain p-6 sm:p-8 ${
                          (focusedSwatch.image || focusedPiece.product.image)
                            .toLowerCase()
                            .endsWith('.png')
                            ? 'df-ph-multiply'
                            : ''
                        }`}
                      />
                      <Link
                        href={`/showcase/products/${focusedPiece.productId}`}
                        onClick={(e) =>
                          handleNav(
                            e,
                            `/showcase/products/${focusedPiece.productId}`,
                            focusedPiece.productId
                          )
                        }
                        className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 min-h-[44px] sm:min-h-0 h-11 sm:h-9 px-4 rounded-full bg-white/95 border border-[#e6e3dd] hover:border-[#FF7700] hover:text-[#FF7700] text-[11.5px] font-medium uppercase tracking-[0.08em] inline-flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <span>Open {focusedPiece.product.name}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <>
                      <LiveSetStage set={set} swatchMap={swatchMap} priority />
                      <StageCraftOverlay
                        title={set.name}
                        callouts={callouts}
                        imageAspect={set.imageAspect ?? 16 / 9}
                        layout="cover"
                        defaultInspect={false}
                        hideHud
                        activeCalloutId={activePinId}
                        onActiveChange={(c) => setActivePinId(c?.id ?? null)}
                        onCalloutAction={(c, triggerEl) => {
                          if (c.href) {
                            navigateWithOrigin(c.href, triggerEl, c.productId);
                          }
                        }}
                      />
                    </>
                  )}
                </div>
              </div>

              <StageCraftMobileCard
                callout={stageTarget === 'hero' ? activePinCallout : null}
                onAction={(c, triggerEl) => {
                  if (c.href) navigateWithOrigin(c.href, triggerEl, c.productId);
                }}
                onDismiss={() => setActivePinId(null)}
              />

              {/* In-Scene Multi-Piece Finish Mixer (compare sofa, table & chair swatches side-by-side live in the room image) */}
              <div
                data-testid="live-set-finish-mixer"
                className="p-3.5 bg-[#f7f6f4] border border-[#e6e3dd] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#FF7700]" aria-hidden="true" />
                    <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#141311]">
                      Mix finishes live in set image
                    </p>
                  </div>
                  {hasCustomFinishes ? (
                    <button
                      type="button"
                      onClick={resetAllFinishes}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#726d64] hover:text-[#FF7700] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset original</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#726d64]">
                      Pick any color per piece to preview together
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {set.resolvedPieces.map((piece) => {
                    const chosenIdx = swatchMap[piece.productId] ?? piece.defaultSwatchIndex;
                    const activeSw = piece.product.swatches[chosenIdx] ?? piece.product.swatches[0];
                    const isActivePin = activePinId === piece.productId;
                    return (
                      <div
                        key={`mixer-${piece.productId}`}
                        onMouseEnter={() => setActivePinId(piece.productId)}
                        className={`p-2.5 bg-white border transition-colors ${
                          isActivePin ? 'border-[#FF7700]/60' : 'border-[#e6e3dd]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <span className="text-[10px] uppercase tracking-[0.09em] text-[#FF7700] font-semibold truncate">
                            {piece.roleLabel}
                          </span>
                          <span className="text-[10.5px] text-[#726d64] truncate">
                            {activeSw?.name}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {piece.product.swatches.slice(0, 6).map((sw, idx) => {
                            const selected = idx === chosenIdx;
                            return (
                              <button
                                key={`stage-sw-${piece.productId}-${sw.name}`}
                                type="button"
                                title={sw.name}
                                data-testid={`stage-swatch-${piece.productId}-${idx}`}
                                aria-label={`Preview ${sw.name} on ${piece.product.name} in room`}
                                aria-pressed={selected}
                                onClick={() => {
                                  setStageTarget('hero');
                                  handlePieceSwatchSelect(piece.productId, idx);
                                }}
                                className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5 df-squash-press"
                              >
                                <span
                                  className={`w-3.5 h-3.5 rounded-full border border-black/20 transition-transform ${
                                    selected
                                      ? 'ring-1 ring-offset-2 ring-[#FF7700] scale-110'
                                      : 'opacity-80'
                                  }`}
                                  style={{ backgroundColor: sw.hex }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stage Switcher Strip: Room Shot + Individual Piece Cutouts */}
              <div className="df-mask-edges-x df-rubberband-x flex items-center gap-2.5 overflow-x-auto pb-1 pr-2">
                <button
                  type="button"
                  onClick={() => setStageTarget('hero')}
                  className={`relative w-24 h-16 shrink-0 overflow-hidden border cursor-pointer transition-all ${
                    stageTarget === 'hero'
                      ? 'border-[#FF7700] ring-1 ring-[#FF7700]'
                      : 'border-[#e6e3dd] hover:border-[#141311]'
                  }`}
                >
                  <Image
                    src={set.heroImage}
                    alt={`${set.name} room view`}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-[#141311]/75 text-white text-[9.5px] uppercase tracking-[0.08em] py-0.5 text-center">
                    Room view
                  </span>
                </button>

                {set.resolvedPieces.map((piece) => {
                  const idx = swatchMap[piece.productId] ?? piece.defaultSwatchIndex;
                  const sw = piece.product.swatches[idx] ?? piece.product.swatches[0];
                  const imgSrc = sw.image || piece.product.image;
                  const isPng = imgSrc.toLowerCase().endsWith('.png');
                  const active = stageTarget === piece.productId;
                  return (
                    <button
                      key={piece.productId}
                      type="button"
                      onClick={() => {
                        setStageTarget(piece.productId);
                        setActivePinId(piece.productId);
                      }}
                      className={`relative w-20 h-16 bg-[#f7f6f4] shrink-0 overflow-hidden border cursor-pointer transition-all ${
                        active
                          ? 'border-[#FF7700] ring-1 ring-[#FF7700]'
                          : 'border-[#e6e3dd] hover:border-[#141311]'
                      }`}
                    >
                      <Image
                        src={imgSrc}
                        alt={piece.product.name}
                        fill
                        sizes="80px"
                        className={`object-contain p-1.5 ${isPng ? 'df-ph-multiply' : ''}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Configuration, Individual Product Links & Add Set CTA */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2.5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                  {set.eyebrow} · {set.pricing.totalUnits} pieces
                </p>
                <h1
                  tabIndex={-1}
                  data-d2c-page-heading="true"
                  className="text-[clamp(2rem,3.6vw,3rem)] font-normal tracking-[-0.035em] leading-[1.06] focus:outline-none"
                >
                  <CipherText text={set.name} triggerKey={set.slug} durationMs={300} />
                </h1>
                <p className="text-[15px] leading-relaxed text-[#4b4842]">{set.tagline}</p>
              </div>

              {/* Combined Price + 5% Discount + Early Shipping Block */}
              <div className="p-4 bg-[#f7f6f4] border border-[#e6e3dd] space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[#4b4842]">
                  <span>Individual pieces total</span>
                  <span className="line-through tabular-nums">
                    {formatInr(set.pricing.individualTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px] text-[#27AE60] font-medium">
                  <span>Curated set savings ({set.pricing.discountPct}% off)</span>
                  <span className="tabular-nums">-{formatInr(set.pricing.discountAmount)}</span>
                </div>
                <div className="flex items-center justify-between text-[12px] text-[#4b4842]">
                  <span>Delivery &amp; placement</span>
                  <span className={estimatedShippingInr === 0 ? 'text-[#27AE60] font-medium' : 'tabular-nums'}>
                    {estimatedShippingInr === 0 ? 'FREE' : formatInr(estimatedShippingInr)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#e6e3dd] flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-[13px] font-medium uppercase tracking-[0.08em] text-[#141311] block">
                      Complete Set Total
                    </span>
                    <span className="text-[11px] text-[#726d64]">Inclusive of 18% GST</span>
                  </div>
                  <CountUpPrice
                    value={estimatedOrderTotalInr}
                    className="text-[24px] font-semibold"
                  />
                </div>
              </div>

              {/* Included Pieces with Swatch Selectors & Product Links */}
              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64] font-semibold">
                  Customize finishes &amp; inspect individual pieces
                </p>
                <ul className="divide-y divide-[#e6e3dd] border-y border-[#e6e3dd]">
                  {set.resolvedPieces.map((piece) => {
                    const swatchIdx = swatchMap[piece.productId] ?? piece.defaultSwatchIndex;
                    const activeSw =
                      piece.product.swatches[swatchIdx] ?? piece.product.swatches[0];
                    const productHref = `/showcase/products/${piece.productId}`;
                    const isPng = (activeSw.image || piece.product.image)
                      .toLowerCase()
                      .endsWith('.png');

                    return (
                      <li
                        key={piece.productId}
                        onMouseEnter={() => setActivePinId(piece.productId)}
                        className="py-4 flex items-start gap-3.5"
                      >
                        <Link
                          href={productHref}
                          onClick={(e) => handleNav(e, productHref, piece.productId)}
                          className="relative w-16 h-16 bg-[#f7f6f4] shrink-0 overflow-hidden block border border-[#e6e3dd]"
                        >
                          <CrossfadeProductImage
                            src={activeSw.image || piece.product.image}
                            alt={piece.product.name}
                            fill
                            sizes="64px"
                            className={`object-contain p-1.5 ${isPng ? 'df-ph-multiply' : ''}`}
                          />
                        </Link>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10.5px] uppercase tracking-[0.1em] text-[#FF7700] font-semibold">
                                {piece.roleLabel} · Qty {piece.quantity}
                              </p>
                              <Link
                                href={productHref}
                                onClick={(e) => handleNav(e, productHref, piece.productId)}
                                className="inline-flex items-center gap-1 text-[14.5px] font-medium text-[#141311] hover:text-[#FF7700] transition-colors max-w-full"
                              >
                                <span className="truncate">{piece.product.name}</span>
                                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              </Link>
                              <p className="text-[11.5px] text-[#726d64]">
                                {piece.product.dimensions}
                              </p>
                            </div>

                            <span className="text-[13.5px] font-medium tabular-nums shrink-0">
                              {formatInr(piece.product.numericPrice * piece.quantity)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1">
                              {piece.product.swatches.slice(0, 6).map((sw, idx) => {
                                const selected = idx === swatchIdx;
                                return (
                                  <button
                                    key={sw.name}
                                    type="button"
                                    title={sw.name}
                                    aria-label={`Select ${sw.name} for ${piece.product.name}`}
                                    aria-pressed={selected}
                                    onClick={() => {
                                      setStageTarget('hero');
                                      handlePieceSwatchSelect(piece.productId, idx);
                                    }}
                                    className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5 df-squash-press"
                                  >
                                    <span
                                      className={`w-3.5 h-3.5 rounded-full border border-black/15 transition-transform ${
                                        selected ? 'ring-1 ring-offset-2 ring-[#FF7700] scale-110' : 'opacity-80'
                                      }`}
                                      style={{ backgroundColor: sw.hex }}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                            <span className="text-[11px] text-[#726d64] truncate">
                              {activeSw.name}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Primary CTAs */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    addSetToBag(set, swatchMap);
                    triggerConfirm();
                  }}
                  className={`flex-1 min-h-[44px] h-12 px-6 rounded-full text-[12px] font-semibold uppercase tracking-[0.1em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors df-squash-press ${
                    addedPulse
                      ? 'bg-[#FF7700] text-white df-pulse-confirm'
                      : 'bg-[#141311] lg:bg-[#FF7700] lg:hover:bg-[#e56a00] hover:bg-[#FF7700] text-white'
                  }`}
                >
                  <MorphIcon
                    swapped={addedPulse}
                    primary={<Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
                    secondary={<Check className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
                    className="w-4 h-4"
                  />
                  <span>
                    {addedPulse
                      ? 'Set added to cart'
                      : `Add complete set · ${formatInr(set.pricing.setPrice)}`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => openBag(e.currentTarget)}
                  className="min-h-[44px] h-12 px-5 rounded-full border border-[#cfcac0] hover:border-[#141311] text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
                >
                  View cart
                </button>
              </div>

              {/* Highlights & Service Assurance */}
              <div className="space-y-4 pt-2 text-[13px] text-[#4b4842]">
                <ul className="space-y-1.5">
                  {set.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <span className="text-[#FF7700] font-bold">·</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#e6e3dd] text-[12px]">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#FF7700] shrink-0" aria-hidden="true" />
                    <span>{set.leadTime} · Crew installed</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#FF7700] shrink-0" aria-hidden="true" />
                    <span>{set.warranty}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sibling Set in Same Category */}
          {siblingSets.length > 0 ? (
            <section className="pt-10 border-t border-[#e6e3dd] space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                    More in {set.categoryTitle}
                  </p>
                  <h2 className="text-[clamp(1.5rem,2.4vw,2rem)] font-medium tracking-[-0.03em]">
                    Pair or compare the other {set.categoryTitle} set
                  </h2>
                </div>

                <Link
                  href="/showcase/sets"
                  onClick={(e) => handleNav(e, '/showcase/sets')}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.08em] text-[#141311] border-b border-[#FF7700] pb-1 hover:text-[#FF7700] transition-colors"
                >
                  <span>All curated sets</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
                {siblingSets.map((other) => (
                  <ShowcaseSetCard
                    key={other.id}
                    set={other}
                    onNavigate={navigateWithOrigin}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </main>

      <D2cFooter />

      {/* Pinned mobile bottom CTA bar (< lg): single #FF7700 CTA with early set savings & total */}
      <div
        data-testid="d2c-set-mobile-bottom-bar"
        className="lg:hidden fixed inset-x-0 bottom-0 z-45 bg-white/95 backdrop-blur-md border-t border-[#e6e3dd] px-4 pt-2.5 df-safe-bottom shadow-[0_-8px_24px_rgba(20,19,17,0.08)]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#27AE60] font-medium truncate">
              Save {formatInr(set.pricing.discountAmount)} · {estimatedShippingInr === 0 ? 'Free shipping' : `+ ${formatInr(estimatedShippingInr)}`}
            </p>
            <p className="text-[16px] font-semibold text-[#141311] tabular-nums">
              <CountUpPrice value={estimatedOrderTotalInr} />
            </p>
          </div>
          <button
            type="button"
            data-testid="d2c-set-mobile-add"
            onClick={(e) => {
              addSetToBag(set, swatchMap);
              triggerConfirm();
              openBag(e.currentTarget);
            }}
            className="min-h-[44px] h-11 px-5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] shrink-0 whitespace-nowrap df-squash-press cursor-pointer"
          >
            {addedPulse ? 'Added set' : `Add set · ${formatInr(set.pricing.setPrice)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
