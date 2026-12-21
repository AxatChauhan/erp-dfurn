'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, Info, SlidersHorizontal } from 'lucide-react';
import { D2C_PRODUCTS, type D2CProduct } from './d2cCatalogEnrichment';
import { D2C_MEDIA } from './d2cMediaManifest';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { CrossfadeProductImage } from './ShowcaseMicroUI';
import { DrapedMaterialSample } from './DrapedMaterialSample';
import { ProductDimensionsSection } from './ProductDimensionsSection';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { StageCraftOverlay } from './StageCraftOverlay';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';
import { computeWrappedSlideIndex, easeInOutCubic } from './d2cMotionUtils';
import {
  CUSHION_PROFILE_OPTIONS,
  FRAME_FINISH_OPTIONS,
  ROPE_WEAVE_COLORS,
  WEAVE_ROPE_STYLES,
  formatCustomConfigLabel,
  selectRelatedProducts,
} from './d2cCustomizationOptions';
import { useShowcase } from './ShowcaseContext';

export function ProductDetailClient({ product }: { product: D2CProduct }) {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    saveSwatchSample,
    navigateWithOrigin,
    openBag,
    openCustomize,
    recentlyViewedIds,
    recordRecentlyViewed,
  } = useShowcase();

  const activeIdx = selectedSwatches[product.id] ?? 0;
  const activeFabric = product.fabricGallery[activeIdx] ?? product.fabricGallery[0];
  const isPngCutout = (activeFabric.image || product.image).toLowerCase().endsWith('.png');
  const [stageMode, setStageMode] = useState<'product' | 'fabric'>('product');
  const [openAccordion, setOpenAccordion] = useState<string | null>('dimensions');
  const [measuredAspect, setMeasuredAspect] = useState<number | null>(null);

  // Full finish customization state (fabric/color + weave/rope + frame + cushion)
  const [customTab, setCustomTab] = useState<'finish' | 'weave' | 'frame'>('finish');
  const [weaveStyleIdx, setWeaveStyleIdx] = useState(0);
  const [ropeColorIdx, setRopeColorIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [cushionIdx, setCushionIdx] = useState(0);
  const [relatedTab, setRelatedTab] = useState<'recommended' | 'recently-viewed'>('recommended');

  const weaveStyle = WEAVE_ROPE_STYLES[weaveStyleIdx] ?? WEAVE_ROPE_STYLES[0];
  const ropeColor = ROPE_WEAVE_COLORS[ropeColorIdx] ?? ROPE_WEAVE_COLORS[0];
  const frameFinish = FRAME_FINISH_OPTIONS[frameIdx] ?? FRAME_FINISH_OPTIONS[0];
  const cushionFeel = CUSHION_PROFILE_OPTIONS[cushionIdx] ?? CUSHION_PROFILE_OPTIONS[0];
  const hasCustomOptions =
    weaveStyleIdx !== 0 || ropeColorIdx !== 0 || frameIdx !== 0 || cushionIdx !== 0;

  const fullConfigLabel = useMemo(
    () =>
      hasCustomOptions
        ? formatCustomConfigLabel({
            swatchName: activeFabric.name,
            weaveStyle: weaveStyle.label,
            weaveColor: ropeColor.name,
            frameFinish: frameFinish.name,
            cushionFeel: cushionFeel.name,
          })
        : activeFabric.name,
    [activeFabric.name, cushionFeel.name, frameFinish.name, hasCustomOptions, ropeColor.name, weaveStyle.label]
  );

  useEffect(() => {
    recordRecentlyViewed(product.id);
  }, [product.id, recordRecentlyViewed]);

  // Continuously sliding & looping PDP gallery state (no pause button)
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hoverPauseRef = useRef(false);
  const holdUntilRef = useRef(0);
  const jumpRafRef = useRef<number | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const gallerySlides = useMemo(() => {
    const primaryCat = product.primaryCategories[0] ?? 'outdoor';
    const catHeroMap: Record<string, { furnished: string; category: string; detail: string; extra: string }> = {
      living: {
        furnished: D2C_MEDIA.hero.living.furnished,
        category: D2C_MEDIA.categories.living,
        detail: D2C_MEDIA.custom.weaveDetail,
        extra: D2C_MEDIA.journey[4],
      },
      bedroom: {
        furnished: D2C_MEDIA.hero.bedroom.furnished,
        category: D2C_MEDIA.categories.bedroom,
        detail: D2C_MEDIA.custom.weaveDetail,
        extra: D2C_MEDIA.custom.swatchesFlatlay,
      },
      outdoor: {
        furnished: D2C_MEDIA.lifestyle.terrace,
        category: D2C_MEDIA.categories.outdoor,
        detail: D2C_MEDIA.custom.weaveDetail,
        extra: D2C_MEDIA.lifestyle.pool,
      },
      'work-from-home': {
        furnished: D2C_MEDIA.hero.wfh.furnished,
        category: D2C_MEDIA.categories.wfh,
        detail: D2C_MEDIA.custom.swatchesFlatlay,
        extra: D2C_MEDIA.journey[2],
      },
      foyers: {
        furnished: D2C_MEDIA.hero.foyers.furnished,
        category: D2C_MEDIA.categories.foyers,
        detail: D2C_MEDIA.custom.weaveDetail,
        extra: D2C_MEDIA.journey[4],
      },
    };
    const catMedia = catHeroMap[primaryCat] ?? catHeroMap.outdoor;

    const candidates: Array<{
      id: string;
      src: string;
      alt: string;
      label: string;
      wide?: boolean;
    }> = [
      {
        id: 'room-context',
        src: catMedia.furnished,
        alt: `${product.name} architectural setting`,
        label: 'Architectural setting',
        wide: true,
      },
      {
        id: 'lifestyle-hero',
        src: product.lifestyleImage,
        alt: `${product.name} styled in a room`,
        label: 'Styled in room',
        wide: true,
      },
      {
        id: 'craft-detail',
        src: catMedia.detail,
        alt: `${product.name} craft and joinery detail`,
        label: 'Craft detail',
      },
      {
        id: 'extra-editorial',
        src: catMedia.extra,
        alt: `${product.name} material and environment`,
        label: 'In environment',
      },
      {
        id: 'active-macro',
        src: activeFabric.macroImage || product.swatchMacroImage,
        alt: `${activeFabric.name} weave close-up`,
        label: `${activeFabric.name} finish`,
      },
      {
        id: 'category-editorial',
        src: catMedia.category,
        alt: `${product.rangeLabel} collection scene`,
        label: product.rangeLabel,
        wide: true,
      },
      {
        id: 'swatches-flatlay',
        src: D2C_MEDIA.custom.swatchesFlatlay,
        alt: 'Studio fabric & timber swatch collection',
        label: 'Material palette',
      },
    ];

    if (primaryCat === 'outdoor') {
      candidates.splice(3, 0, {
        id: 'balcony-lounge',
        src: D2C_MEDIA.lifestyle.balconyLounge,
        alt: 'All-weather lounge overlooking water',
        label: 'Waterfront lounge',
        wide: true,
      });
      candidates.splice(5, 0, {
        id: 'terrace-sun',
        src: D2C_MEDIA.rigidity.livelinessSun,
        alt: 'Outdoor weave in natural sunlight',
        label: 'Sunlit outdoor',
      });
    }

    const seenSrcs = new Set<string>();
    const slides: typeof candidates = [];
    for (const item of candidates) {
      if (slides.length >= 6) break;
      if (item.src && !seenSrcs.has(item.src)) {
        seenSrcs.add(item.src);
        slides.push(item);
      }
    }
    return slides;
  }, [activeFabric.macroImage, activeFabric.name, product]);

  const getLoopWidth = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 0;
    const firstClone = track.children.item(gallerySlides.length) as HTMLElement | null;
    if (firstClone && firstClone.offsetLeft > 0) return firstClone.offsetLeft;
    return track.scrollWidth > track.clientWidth ? track.scrollWidth / 2 : 0;
  }, [gallerySlides.length]);

  const scrollToSlide = useCallback(
    (nextIndex: number, announce: boolean) => {
      const track = trackRef.current;
      const wrapped = computeWrappedSlideIndex(nextIndex, gallerySlides.length, 0);
      setActiveSlide(wrapped);
      if (announce) {
        setStatusAnnouncement(`Slide ${wrapped + 1} of ${gallerySlides.length}`);
      }
      if (!track) return;
      const targetEl = track.children.item(wrapped) as HTMLElement | null;
      if (!targetEl) return;

      const loopWidth = getLoopWidth();
      const targetLeft = loopWidth > 0 ? targetEl.offsetLeft % loopWidth : targetEl.offsetLeft;
      // Start slightly scrolled into Slide 0 so both left & right neighbors peek like the editorial layout
    if (track.scrollLeft === 0) {
      const firstSlide = track.children.item(0) as HTMLElement | null;
      if (firstSlide && firstSlide.offsetWidth > 0) {
        track.scrollLeft = Math.round(firstSlide.offsetWidth * 0.65);
      }
    }

    const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      holdUntilRef.current = performance.now() + 1200;
      if (jumpRafRef.current !== null) window.cancelAnimationFrame(jumpRafRef.current);

      if (prefersReduced) {
        track.scrollLeft = targetLeft;
        return;
      }

      const startLeft = track.scrollLeft;
      const diff = targetLeft - startLeft;
      const startAt = performance.now();
      const dur = 420;
      const animate = (now: number) => {
        const t = Math.min(1, (now - startAt) / dur);
        track.scrollLeft = startLeft + diff * easeInOutCubic(t);
        if (t < 1) {
          jumpRafRef.current = window.requestAnimationFrame(animate);
        } else {
          jumpRafRef.current = null;
        }
      };
      jumpRafRef.current = window.requestAnimationFrame(animate);
    },
    [gallerySlides.length, getLoopWidth]
  );

  // Continuous 60fps marquee slide & seamless loop across duplicated trail
  useEffect(() => {
    const track = trackRef.current;
    if (!track || gallerySlides.length <= 1) return;

    // Start slightly scrolled into Slide 0 so both left & right neighbors peek like the editorial layout
    if (track.scrollLeft === 0) {
      const firstSlide = track.children.item(0) as HTMLElement | null;
      if (firstSlide && firstSlide.offsetWidth > 0) {
        track.scrollLeft = Math.round(firstSlide.offsetWidth * 0.65);
      }
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastNow = performance.now();
    let lastDotSync = 0;

    const syncActiveMarker = () => {
      const loopWidth = getLoopWidth();
      const rawLeft = loopWidth > 0 ? track.scrollLeft % loopWidth : track.scrollLeft;
      let closest = 0;
      let bestDist = Infinity;
      for (let i = 0; i < gallerySlides.length; i += 1) {
        const child = track.children.item(i) as HTMLElement | null;
        if (!child) continue;
        const dist = Math.abs(child.offsetLeft - rawLeft);
        if (dist < bestDist) {
          bestDist = dist;
          closest = i;
        }
      }
      setActiveSlide((prev) => (prev === closest ? prev : closest));
    };

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (!prefersReduced && !hoverPauseRef.current && now >= holdUntilRef.current && jumpRafRef.current === null) {
        const loopWidth = getLoopWidth();
        if (loopWidth > 0) {
          let nextLeft = track.scrollLeft + dtSec * 46;
          if (nextLeft >= loopWidth) {
            nextLeft -= loopWidth;
          }
          track.scrollLeft = nextLeft;
        }
      }

      if (now - lastDotSync > 140) {
        lastDotSync = now;
        syncActiveMarker();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (jumpRafRef.current !== null) window.cancelAnimationFrame(jumpRafRef.current);
    };
  }, [gallerySlides.length, getLoopWidth]);

  const recommendedProducts = useMemo(
    () => selectRelatedProducts(product, D2C_PRODUCTS, recentlyViewedIds, 'recommended', 4),
    [product, recentlyViewedIds]
  );

  const recentlyViewedProducts = useMemo(
    () => selectRelatedProducts(product, D2C_PRODUCTS, recentlyViewedIds, 'recently-viewed', 4),
    [product, recentlyViewedIds]
  );

  const pairsWellWith = useMemo(() => {
    const ids = product.pairsWithIds ?? [];
    const matched = ids
      .map((id) => D2C_PRODUCTS.find((p) => p.id === id))
      .filter((p): p is D2CProduct => Boolean(p && p.id !== product.id));
    if (matched.length > 0) return matched;
    return D2C_PRODUCTS.filter((p) => p.id !== product.id && p.rangeSlug !== product.rangeSlug).slice(0, 2);
  }, [product]);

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

      <main id="d2c-main-content" className="pt-16">
          {/* Top Continuously Sliding & Looping Full-Bleed Editorial Photo Gallery */}
          <section
            aria-roledescription="carousel"
            aria-label={`${product.name} photo gallery`}
            data-testid="d2c-pdp-carousel"
            onMouseEnter={() => {
              hoverPauseRef.current = true;
            }}
            onMouseLeave={() => {
              hoverPauseRef.current = false;
            }}
            onFocus={() => {
              hoverPauseRef.current = true;
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                hoverPauseRef.current = false;
              }
            }}
            className="relative bg-white group/gallery"
          >
            {/* Subtle edge prev/next buttons revealed on hover or keyboard focus */}
            <div className="pointer-events-none absolute inset-x-3 sm:inset-x-5 top-1/2 -translate-y-1/2 z-10 flex items-center justify-between opacity-0 group-hover/gallery:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
              <button
                type="button"
                data-testid="d2c-pdp-carousel-prev"
                aria-label="Previous slide"
                onClick={() => {
                  scrollToSlide(computeWrappedSlideIndex(activeSlide, gallerySlides.length, -1), true);
                }}
                className="pointer-events-auto w-10 h-10 rounded-full bg-white/88 backdrop-blur-md border border-[#141311]/15 text-[#141311] hover:border-[#FF7700] hover:text-[#FF7700] shadow-md flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="d2c-pdp-carousel-next"
                aria-label="Next slide"
                onClick={() => {
                  scrollToSlide(computeWrappedSlideIndex(activeSlide, gallerySlides.length, 1), true);
                }}
                className="pointer-events-auto w-10 h-10 rounded-full bg-white/88 backdrop-blur-md border border-[#141311]/15 text-[#141311] hover:border-[#FF7700] hover:text-[#FF7700] shadow-md flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div
              ref={trackRef}
              tabIndex={0}
              role="group"
              aria-label="Slides"
              className="df-carousel-marquee gap-1 bg-white df-no-scrollbar"
            >
              {gallerySlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${idx + 1} of ${gallerySlides.length}: ${slide.label}`}
                  data-testid={`d2c-pdp-slide-${idx}`}
                  className={`relative bg-[#eeece8] overflow-hidden ${
                    slide.wide
                      ? 'flex-[0_0_88vw] sm:flex-[0_0_62vw] md:flex-[0_0_44vw] lg:flex-[0_0_41vw]'
                      : 'flex-[0_0_78vw] sm:flex-[0_0_52vw] md:flex-[0_0_38vw] lg:flex-[0_0_35vw]'
                  } aspect-[4/4.4] md:aspect-auto md:h-[calc(100svh-8.5rem)] md:min-h-[460px] md:max-h-[760px]`}
                >
                  <Image
                    src={slide.src}
                    alt={slide.alt}
                    fill
                    priority={idx <= 2}
                    sizes="(min-width: 1024px) 41vw, 88vw"
                    className="object-cover"
                  />
                </div>
              ))}

              {/* Cloned trailing strip for seamless infinite horizontal gallery loop */}
              {gallerySlides.map((slide) => (
                <div
                  key={`loop-${slide.id}`}
                  aria-hidden="true"
                  inert
                  className={`relative bg-[#eeece8] overflow-hidden ${
                    slide.wide
                      ? 'flex-[0_0_88vw] sm:flex-[0_0_62vw] md:flex-[0_0_44vw] lg:flex-[0_0_41vw]'
                      : 'flex-[0_0_78vw] sm:flex-[0_0_52vw] md:flex-[0_0_38vw] lg:flex-[0_0_35vw]'
                  } aspect-[4/4.4] md:aspect-auto md:h-[calc(100svh-8.5rem)] md:min-h-[460px] md:max-h-[760px]`}
                >
                  <Image
                    src={slide.src}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 41vw, 88vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>

            <p className="sr-only" role="status" aria-live="polite">
              {statusAnnouncement}
            </p>

            {/* Centered slide marker pills revealed subtly on hover or focus */}
            <div className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex items-center justify-center opacity-0 group-hover/gallery:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
              <nav
                aria-label="Choose a photo slide"
                className="pointer-events-auto flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-white/86 backdrop-blur-md border border-[#141311]/12 shadow-sm"
              >
                {gallerySlides.map((slide, idx) => {
                  const current = idx === activeSlide;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`Go to slide ${idx + 1}: ${slide.label}`}
                      aria-current={current ? 'true' : undefined}
                      onClick={() => scrollToSlide(idx, true)}
                      className="df-carousel-marker"
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-1.5 rounded-full transition-all ${
                          current ? 'w-5 bg-[#FF7700]' : 'w-1.5 bg-[#141311]/35 hover:bg-[#141311]/65'
                        }`}
                      />
                    </button>
                  );
                })}
              </nav>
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
                <span className="w-5 h-5 rounded-sm overflow-hidden border border-black/15 shrink-0">
                  <DrapedMaterialSample hex={activeFabric.hex} family={activeFabric.family} variant="chip" />
                </span>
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
                  addToBag(product, fullConfigLabel);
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
                      className="flex items-center gap-3.5 py-2 hover:bg-[#f7f6f4]/70 rounded-lg px-1.5 -mx-1.5 transition-colors"
                    >
                      <div className="relative w-14 h-14 shrink-0 bg-transparent">
                        <Image src={item.image} alt={item.name} fill sizes="56px" className="object-contain p-1 df-ph-multiply" />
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

            {/* Center column: PRODUCT (with StageCraftOverlay + Crossfade) / FABRIC draped wavy sample toggle */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/4.8] w-full bg-white overflow-hidden">
                <div className="absolute top-4 left-4 z-30 inline-flex items-center bg-white/95 backdrop-blur-sm p-0.5 rounded-sm border border-[#e6e3dd] shadow-xs">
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
                  className={`absolute inset-6 sm:inset-10 transition-opacity duration-300 ${
                    stageMode === 'product' ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <CrossfadeProductImage
                    src={activeFabric.image || product.image}
                    alt={`${product.name} in ${activeFabric.name}`}
                    fill
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    onAspectMeasured={setMeasuredAspect}
                    className={`object-contain ${isPngCutout ? 'df-ph-multiply' : ''}`}
                  />
                  {product.callouts.length > 0 ? (
                    <StageCraftOverlay
                      title={product.name}
                      callouts={product.callouts}
                      sketchSrc={product.sketchSrc}
                      imageAspect={measuredAspect ?? product.imageAspect ?? 1.6}
                      scale={1}
                      hudClassName="max-sm:!-left-2 max-sm:!-bottom-2 sm:!-left-5 sm:!-bottom-5"
                    />
                  ) : null}
                </div>

                <div
                  className={`absolute inset-0 transition-opacity duration-300 ${
                    stageMode === 'fabric' ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <DrapedMaterialSample
                    hex={customTab === 'weave' ? ropeColor.hex : activeFabric.hex}
                    family={customTab === 'weave' ? 'Star Rope' : activeFabric.family}
                    name={customTab === 'weave' ? ropeColor.name : activeFabric.name}
                    variant="stage"
                  />
                  <div className="absolute left-4 bottom-4 px-3.5 py-2 rounded-full bg-white/88 backdrop-blur-md border border-black/10 text-[#141311] text-[12px] font-medium shadow-sm">
                    {customTab === 'weave'
                      ? `${ropeColor.name} · ${weaveStyle.label}`
                      : `${activeFabric.name} · ${activeFabric.family}`}
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: studio material, weaves & ropes, frame & cushion configurator + accordions */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-[#f7f6f4] p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#e6e3dd] pb-2.5">
                  <div className="flex items-center gap-3" role="tablist" aria-label="Product customization options">
                    {[
                      { id: 'finish' as const, label: product.materialFamily, tid: 'd2c-pdp-tab-finish' },
                      { id: 'weave' as const, label: 'Weaves & Rope', tid: 'd2c-pdp-tab-weave' },
                      { id: 'frame' as const, label: 'Frame & Core', tid: 'd2c-pdp-tab-frame' },
                    ].map((tab) => {
                      const active = customTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          data-testid={tab.tid}
                          aria-selected={active}
                          onClick={() => setCustomTab(tab.id)}
                          className={`text-[12.5px] pb-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'font-semibold text-[#141311] border-[#FF7700]'
                              : 'text-[#726d64] border-transparent hover:text-[#141311]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  <span title="All fabrics, weaves, ropes, and frames are crafted to order" className="text-[#726d64]">
                    <Info className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                </div>

                {customTab === 'finish' && (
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
                        >
                          <DrapedMaterialSample hex={sw.hex} family={sw.family} variant="tile" />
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
                )}

                {customTab === 'weave' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#726d64] block">
                        Weave &amp; Rope Pattern
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {WEAVE_ROPE_STYLES.map((st, idx) => {
                          const selected = idx === weaveStyleIdx;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setWeaveStyleIdx(idx)}
                              className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                                selected
                                  ? 'border-[#FF7700] bg-white text-[#141311] shadow-xs'
                                  : 'border-[#e6e3dd] bg-white/60 text-[#4b4842] hover:border-[#141311]/40'
                              }`}
                            >
                              <span className="text-[12px] font-semibold block">{st.label}</span>
                              <span className="text-[10.5px] text-[#726d64] line-clamp-1">{st.spec}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#726d64] block">
                        Rope / Cord Shade · {ropeColor.name}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {ROPE_WEAVE_COLORS.map((rc, idx) => {
                          const selected = idx === ropeColorIdx;
                          return (
                            <button
                              key={rc.id}
                              type="button"
                              aria-label={`Select rope color ${rc.name}`}
                              aria-pressed={selected}
                              onClick={() => setRopeColorIdx(idx)}
                              className={`relative w-8 h-8 rounded-full overflow-hidden border cursor-pointer transition-transform ${
                                selected ? 'border-[#FF7700] ring-2 ring-[#FF7700] ring-offset-1 scale-105' : 'border-black/15 hover:scale-105'
                              }`}
                            >
                              <DrapedMaterialSample hex={rc.hex} family="Star Rope" variant="chip" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {customTab === 'frame' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#726d64] block">
                        Timber / Powder Coat · {frameFinish.name}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {FRAME_FINISH_OPTIONS.map((fr, idx) => {
                          const selected = idx === frameIdx;
                          return (
                            <button
                              key={fr.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setFrameIdx(idx)}
                              className={`px-2.5 py-1.5 rounded-full border text-[11px] flex items-center gap-1.5 cursor-pointer transition ${
                                selected
                                  ? 'border-[#141311] bg-[#141311] text-white'
                                  : 'border-[#e6e3dd] bg-white text-[#141311] hover:border-[#FF7700]'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: fr.hex }}
                              />
                              <span>{fr.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#726d64] block">
                        Cushion Comfort Core
                      </span>
                      <div className="space-y-1.5">
                        {CUSHION_PROFILE_OPTIONS.map((cp, idx) => {
                          const selected = idx === cushionIdx;
                          return (
                            <button
                              key={cp.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setCushionIdx(idx)}
                              className={`w-full text-left px-3 py-2 rounded-lg border transition cursor-pointer flex items-center justify-between gap-2 ${
                                selected
                                  ? 'border-[#FF7700] bg-white text-[#141311]'
                                  : 'border-[#e6e3dd] bg-white/60 text-[#4b4842] hover:border-[#141311]/40'
                              }`}
                            >
                              <span className="text-[12px] font-semibold">{cp.name}</span>
                              <span className="text-[11px] text-[#726d64] truncate">{cp.detail}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-1 border-t border-[#e6e3dd]">
                  <p className="text-[12.5px] leading-snug text-[#141311]" data-testid="d2c-pdp-config-summary">
                    <CipherText
                      text={fullConfigLabel}
                      triggerKey={`${product.id}-${activeIdx}-${weaveStyleIdx}-${ropeColorIdx}-${frameIdx}-${cushionIdx}`}
                      durationMs={220}
                    />
                  </p>
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <button
                      type="button"
                      data-testid="d2c-request-sample"
                      onClick={() =>
                        saveSwatchSample({
                          productId: product.id,
                          productName: product.name,
                          swatchName: fullConfigLabel,
                          hex: customTab === 'weave' ? ropeColor.hex : activeFabric.hex,
                          macroImage: activeFabric.macroImage,
                        })
                      }
                      className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#FF7700] hover:text-[#141311] cursor-pointer transition-colors"
                    >
                      Request a sample &gt;
                    </button>

                    <button
                      type="button"
                      onClick={(e) => openCustomize(product.id, e.currentTarget)}
                      className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.1em] font-medium text-[#4b4842] hover:text-[#FF7700] cursor-pointer transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>All Studio Options</span>
                    </button>
                  </div>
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

          {/* Architectural 2-column Dimensions section under product photo */}
          <ProductDimensionsSection product={product} />

          {/* Bottom Related Products Strip: Recommended + Recently Viewed tabs */}
          <section
            data-testid="d2c-pdp-related"
            aria-label="You may also like"
            className="border-t border-[#e6e3dd] bg-white px-5 sm:px-8 lg:px-12 py-14 sm:py-16"
          >
            <div className="max-w-[1440px] mx-auto space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e6e3dd] pb-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                    Curated pairings
                  </p>
                  <h2 className="text-[24px] sm:text-[32px] font-medium tracking-[-0.025em] mt-1">
                    You may also like
                  </h2>
                </div>

                <div className="flex items-center gap-2" role="tablist" aria-label="Related product lists">
                  <button
                    type="button"
                    role="tab"
                    data-testid="d2c-pdp-related-tab-recommended"
                    aria-selected={relatedTab === 'recommended'}
                    onClick={() => setRelatedTab('recommended')}
                    className={`px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.1em] font-medium cursor-pointer transition-colors ${
                      relatedTab === 'recommended'
                        ? 'bg-[#141311] text-white'
                        : 'bg-[#f7f6f4] text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    Recommended
                  </button>
                  <button
                    type="button"
                    role="tab"
                    data-testid="d2c-pdp-related-tab-recent"
                    aria-selected={relatedTab === 'recently-viewed'}
                    onClick={() => setRelatedTab('recently-viewed')}
                    className={`px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.1em] font-medium cursor-pointer transition-colors ${
                      relatedTab === 'recently-viewed'
                        ? 'bg-[#141311] text-white'
                        : 'bg-[#f7f6f4] text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    Recently Viewed ({recentlyViewedProducts.length})
                  </button>
                </div>
              </div>

              {relatedTab === 'recommended' || recentlyViewedProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
                  {(relatedTab === 'recommended' ? recommendedProducts : recentlyViewedProducts).map(
                    (rel, idx) => (
                      <ShowcaseProductCard
                        key={rel.id}
                        product={rel}
                        staggerIndex={idx}
                        selectedSwatchIndex={selectedSwatches[rel.id] ?? 0}
                        onSelectSwatch={selectSwatch}
                        onOpenCustomize={(p, el) => openCustomize(p.id, el)}
                        onAddToBag={addToBag}
                        onNavigate={navigateWithOrigin}
                      />
                    )
                  )}
                </div>
              ) : (
                <div className="bg-[#f7f6f4] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-[14px] text-[#4b4842]">
                    Browse a few more pieces across Living, Outdoor, or Bedroom to build your recently viewed list.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRelatedTab('recommended')}
                    className="self-start sm:self-auto px-5 py-2 rounded-full bg-[#FF7700] text-white text-[11px] font-semibold uppercase tracking-[0.1em] cursor-pointer"
                  >
                    Show Recommended
                  </button>
                </div>
              )}
            </div>
          </section>
      </main>

      <D2cFooter />
    </div>
  );
}
