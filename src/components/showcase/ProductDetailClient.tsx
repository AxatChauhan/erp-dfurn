'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Scissors,
  SlidersHorizontal,
} from 'lucide-react';
import { D2C_PRODUCTS, type D2CProduct } from './d2cCatalogEnrichment';
import { D2C_MEDIA } from './d2cMediaManifest';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { LiveProductPreview } from './LiveProductPreview';
import { DrapedMaterialSample } from './DrapedMaterialSample';
import { ProductDimensionsSection } from './ProductDimensionsSection';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { StageCraftMobileCard, StageCraftOverlay, type JoineryCallout } from './StageCraftOverlay';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';
import { computeWrappedSlideIndex, easeInOutCubic } from './d2cMotionUtils';
import { useCompactStageLayout, useMediaMatches } from './usePhoneLayout';
import {
  CUSHION_PROFILE_OPTIONS,
  FRAME_FINISH_OPTIONS,
  ROPE_WEAVE_COLORS,
  WEAVE_ROPE_STYLES,
  selectRelatedProducts,
} from './d2cCustomizationOptions';
import {
  MASTER_FABRIC_CATALOGUES,
  OWN_FABRIC_CREDIT_INR,
  checkPincodeServiceability,
  getDefaultSizeId,
  resolveHybridConfiguration,
  resolveProductCapabilities,
  resolveProductSizes,
  type ChaiseSide,
  type FabricSelectionMode,
  type OwnFabricWay,
} from './d2cHybridEngine';
import { FabricLibraryDrawer } from './FabricLibraryDrawer';
import { ConfiguratorHelpPopover } from './ConfiguratorHelpPopover';
import { SizeFootprintGlyph } from './SizeFootprintGlyph';
import { PdpCraftPillarsSection } from './PdpCraftPillarsSection';
import { ProductReviewsAndWishlist } from './ProductReviewsAndWishlist';
import {
  FREE_DELIVERY_THRESHOLD_INR,
  STANDARD_DELIVERY_FEE_INR,
  formatInr,
} from './quotePricing';
import { useShowcase } from './ShowcaseContext';

export function ProductDetailClient({ product }: { product: D2CProduct }) {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    navigateWithOrigin,
    openBag,
    openCustomize,
    recentlyViewedIds,
    recordRecentlyViewed,
    catalogProducts,
    trackD2cEvent,
  } = useShowcase();
  const productCatalog = catalogProducts.length > 0 ? catalogProducts : D2C_PRODUCTS;

  const activeIdx = selectedSwatches[product.id] ?? 0;
  const activeFabric = product.fabricGallery[activeIdx] ?? product.fabricGallery[0];
  const [stageMode, setStageMode] = useState<'product' | 'fabric' | 'craft'>('product');
  const [openAccordion, setOpenAccordion] = useState<string | null>('dimensions');
  const [measuredAspect, setMeasuredAspect] = useState<number | null>(null);
  const [activeCallout, setActiveCallout] = useState<JoineryCallout | null>(null);
  const compactStage = useCompactStageLayout();
  const isDesktopLg = useMediaMatches('(min-width: 1024px)', true);
  const accordionsTrackRef = useRef<HTMLDivElement | null>(null);
  const accordionManualLockYRef = useRef<number | null>(null);

  // Hybrid customization state (product-truthful capabilities, size/chaise, studio/17-catalogue/own-fabric, weaves, frame, cushion, pincode)
  const productSizes = useMemo(() => resolveProductSizes(product), [product]);
  const capabilities = useMemo(() => resolveProductCapabilities(product), [product]);
  const [sizeId, setSizeId] = useState<string>(() => getDefaultSizeId(productSizes, product));
  const [chaiseSide, setChaiseSide] = useState<ChaiseSide>('left');
  const [fabricMode, setFabricMode] = useState<FabricSelectionMode>('studio');
  const [catalogueId, setCatalogueId] = useState<string>(() =>
    capabilities.isOutdoor ? 'GARDEN' : 'NOVEL'
  );
  const [catalogueShadeCode, setCatalogueShadeCode] = useState<string>(() =>
    capabilities.isOutdoor ? 'GARDEN-18' : 'NOVEL-07'
  );
  const [ownFabricWay, setOwnFabricWay] = useState<OwnFabricWay>('send');
  const [fabricDrawerOpen, setFabricDrawerOpen] = useState(false);

  const [weaveStyleIdx, setWeaveStyleIdx] = useState(0);
  const [ropeColorIdx, setRopeColorIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState<number>(
    () => capabilities.allowedFrameIndices[0] ?? 0
  );
  const [cushionIdx, setCushionIdx] = useState<number>(
    () => capabilities.allowedCushionIndices[0] ?? 0
  );
  const [relatedTab, setRelatedTab] = useState<'recommended' | 'recently-viewed'>('recommended');

  const [pincodeInput, setPincodeInput] = useState('');
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [pincodeResult, setPincodeResult] = useState<{
    validFormat: boolean;
    serviceable: boolean;
    message: string;
  } | null>(null);

  const checkLivePincode = useCallback(async (rawPin: string) => {
    const clean = rawPin.replace(/\D/g, '').slice(0, 6);
    if (!/^[1-8]\d{5}$/.test(clean)) {
      setPincodeResult({
        validFormat: false,
        serviceable: false,
        message: 'Enter a valid 6-digit Indian pincode.',
      });
      return;
    }
    setCheckingPincode(true);
    try {
      const res = await fetch('/api/showcase/delivery/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode: clean }),
      });
      const json = (await res.json().catch(() => null)) as {
        serviceable?: boolean;
        tierName?: string | null;
        note?: string;
        leadDays?: number;
        deliveryFeeInr?: number;
      } | null;
      if (!res.ok || !json) {
        setPincodeResult(checkPincodeServiceability(clean));
        return;
      }
      if (json.serviceable) {
        const feeText =
          json.deliveryFeeInr && json.deliveryFeeInr > 0
            ? ` · Delivery ₹${json.deliveryFeeInr.toLocaleString('en-IN')} (free above ₹50,000)`
            : ' · Free room delivery & setup';
        const pickupText = json.note?.toLowerCase().includes('own-fabric')
          ? ' · Free Own-Fabric pickup'
          : '';
        setPincodeResult({
          validFormat: true,
          serviceable: true,
          message: `${json.tierName || 'Serviceable'} · Ready in ~${json.leadDays ?? 14} days${feeText}${pickupText}`,
        });
      } else {
        setPincodeResult({
          validFormat: true,
          serviceable: false,
          message: json.note || `Online delivery is not available for ${clean} yet.`,
        });
      }
    } catch {
      setPincodeResult(checkPincodeServiceability(clean));
    } finally {
      setCheckingPincode(false);
    }
  }, []);

  useEffect(() => {
    trackD2cEvent('product_view', { productSlug: product.id });
  }, [product.id, trackD2cEvent]);

  const weaveStyle = WEAVE_ROPE_STYLES[weaveStyleIdx] ?? WEAVE_ROPE_STYLES[0];
  const ropeColor = ROPE_WEAVE_COLORS[ropeColorIdx] ?? ROPE_WEAVE_COLORS[0];
  const activeFrame =
    FRAME_FINISH_OPTIONS[
      capabilities.allowedFrameIndices.includes(frameIdx)
        ? frameIdx
        : capabilities.allowedFrameIndices[0]
    ] ?? FRAME_FINISH_OPTIONS[0];
  const cushionFeel =
    CUSHION_PROFILE_OPTIONS[
      capabilities.allowedCushionIndices.includes(cushionIdx)
        ? cushionIdx
        : capabilities.allowedCushionIndices[0] ?? 0
    ] ?? CUSHION_PROFILE_OPTIONS[0];

  const hybridConfig = useMemo(
    () =>
      resolveHybridConfiguration(product, {
        sizeId,
        chaiseSide,
        fabricMode,
        swatchIndex: activeIdx,
        catalogueId,
        catalogueShadeCode,
        ownFabricWay,
        weaveStyleIdx,
        ropeColorIdx,
        frameIdx,
        cushionIdx,
      }),
    [
      product,
      sizeId,
      chaiseSide,
      fabricMode,
      activeIdx,
      catalogueId,
      catalogueShadeCode,
      ownFabricWay,
      weaveStyleIdx,
      ropeColorIdx,
      frameIdx,
      cushionIdx,
    ]
  );

  const fullConfigLabel = hybridConfig.summaryLabel;
  const estimatedShippingInr =
    hybridConfig.configuredPriceInr >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
  const estimatedOrderTotalInr = hybridConfig.configuredPriceInr + estimatedShippingInr;

  const handlePdpAddToBag = (triggerEl?: HTMLElement | null) => {
    const offered =
      'offeredShadeCodes' in product && Array.isArray((product as { offeredShadeCodes?: string[] }).offeredShadeCodes)
        ? (product as { offeredShadeCodes: string[] }).offeredShadeCodes[activeIdx] ?? null
        : null;
    const resolvedShadeCode =
      fabricMode === 'catalogue'
        ? catalogueShadeCode
        : fabricMode === 'own'
          ? 'OWN'
          : offered;
    addToBag(product, fullConfigLabel, hybridConfig.configuredPriceInr, {
      shadeCode: resolvedShadeCode,
      sizeCode: hybridConfig.size.id,
      sizeLabel: hybridConfig.size.label,
      sku: hybridConfig.sku,
    });
    openBag(triggerEl);
  };

  // Hydrate initial ?shade= query param safely if shared via deep link (dfurn-d2c-main pattern)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const shadeQuery = params.get('shade')?.toLowerCase().trim();
    if (!shadeQuery) return;
    const rafId = window.requestAnimationFrame(() => {
      const matchedStudio = product.fabricGallery.findIndex(
        (f) => f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === shadeQuery
      );
      if (matchedStudio >= 0) {
        setFabricMode('studio');
        selectSwatch(product.id, matchedStudio);
        return;
      }
      for (const cat of MASTER_FABRIC_CATALOGUES) {
        const sh = cat.shades.find(
          (s) =>
            s.code.toLowerCase() === shadeQuery ||
            s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === shadeQuery
        );
        if (sh) {
          setFabricMode('catalogue');
          setCatalogueId(cat.id);
          setCatalogueShadeCode(sh.code);
          break;
        }
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [product.id, product.fabricGallery, selectSwatch]);

  useEffect(() => {
    recordRecentlyViewed(product.id);
  }, [product.id, recordRecentlyViewed]);

  // Scroll-sequenced PDP accordions: opens Dimensions -> Materials & care -> Warranty -> Delivery one-by-one,
  // closes the last accordion before releasing seamlessly into the next section.
  useEffect(() => {
    let raf = 0;
    const order = ['dimensions', 'materials', 'warranty', 'delivery'];

    const updateAccordionsOnScroll = () => {
      raf = 0;
      const track = accordionsTrackRef.current;
      if (!track) return;
      if (window.innerWidth < 1024 || window.innerHeight < 620) return;

      if (
        accordionManualLockYRef.current !== null &&
        Math.abs(window.scrollY - accordionManualLockYRef.current) < 90
      ) {
        return;
      }
      accordionManualLockYRef.current = null;

      const rect = track.getBoundingClientRect();
      const stickyAnchor = 136;
      const stickyPanelHeight = 320;
      const scrollable = rect.height - stickyPanelHeight - 40;
      if (scrollable <= 60) return;

      const passed = stickyAnchor - rect.top;
      if (passed < -40) {
        setOpenAccordion('dimensions');
        return;
      }

      const progress = Math.max(0, Math.min(1, passed / scrollable));
      if (progress >= 0.86) {
        setOpenAccordion(null);
      } else {
        const idx = Math.min(order.length - 1, Math.floor((progress / 0.86) * order.length));
        setOpenAccordion(order[idx]);
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateAccordionsOnScroll);
    };

    updateAccordionsOnScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Continuously sliding & looping PDP gallery state (never pauses on mouse hover)
  const trackRef = useRef<HTMLDivElement | null>(null);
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
        detail: '/showcase/cutaways/stitch-boucle-seam.jpg',
        extra: D2C_MEDIA.journey[4],
      },
      bedroom: {
        furnished: D2C_MEDIA.hero.bedroom.furnished,
        category: D2C_MEDIA.categories.bedroom,
        detail: '/showcase/cutaways/foam-triple-density.jpg',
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
        detail: '/showcase/cutaways/frame-hardwood.jpg',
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

      if (!prefersReduced && now >= holdUntilRef.current && jumpRafRef.current === null) {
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
    () => selectRelatedProducts(product, productCatalog, recentlyViewedIds, 'recommended', 4),
    [product, productCatalog, recentlyViewedIds]
  );

  const recentlyViewedProducts = useMemo(
    () => selectRelatedProducts(product, productCatalog, recentlyViewedIds, 'recently-viewed', 4),
    [product, productCatalog, recentlyViewedIds]
  );

  const pairsWellWith = useMemo(() => {
    const ids = product.pairsWithIds ?? [];
    const matched = ids
      .map((id) => productCatalog.find((p) => p.id === id))
      .filter((p): p is D2CProduct => Boolean(p && p.id !== product.id));
    if (matched.length > 0) return matched;
    return productCatalog.filter((p) => p.id !== product.id && p.rangeSlug !== product.rangeSlug).slice(0, 2);
  }, [product, productCatalog]);

  const accordions = [
    {
      id: 'dimensions',
      title: 'Dimensions',
      body: `${hybridConfig.dimensionsText} · Doorway clearance >= ${hybridConfig.doorwayMinMm} mm. Custom ±10 mm sizing available on request.`,
    },
    {
      id: 'materials',
      title: 'Materials & care',
      body: hybridConfig.activeCatalogue
        ? `${hybridConfig.activeCatalogue.label} (${hybridConfig.activeCatalogue.composition}) · ${hybridConfig.activeCatalogue.careNote}`
        : `${product.materials}. Wipe frames with a damp soft cloth; brush woven surfaces gently.`,
    },
    {
      id: 'warranty',
      title: 'Warranty & lead time',
      body: `${product.warranty} · ${hybridConfig.dispatchLabel}.`,
    },
    {
      id: 'delivery',
      title: 'Delivery',
      body: `Complimentary pan-India white-glove delivery on orders above ₹50,000 (₹2,500 standard below).`,
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar transparentAtTop />

      <main id="d2c-main-content" className="pb-24 lg:pb-0">
          {/* Top Continuously Sliding & Looping Full-Bleed Editorial Photo Gallery (stays sticky while sheet slides over it on all screen sizes) */}
          <section
            aria-roledescription="carousel"
            aria-label={`${product.name} photo gallery`}
            data-testid="d2c-pdp-carousel"
            className="sticky top-0 z-0 bg-white group/gallery"
          >
            {/* Subtle edge prev/next buttons (always visible on touch/mobile, hover/focus revealed on desktop) */}
            <div className="pointer-events-none absolute inset-x-3 sm:inset-x-5 top-1/2 -translate-y-1/2 z-10 flex items-center justify-between opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/gallery:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
              <button
                type="button"
                data-testid="d2c-pdp-carousel-prev"
                aria-label="Previous slide"
                onClick={() => {
                  scrollToSlide(computeWrappedSlideIndex(activeSlide, gallerySlides.length, -1), true);
                }}
                className="pointer-events-auto w-11 h-11 lg:w-10 lg:h-10 rounded-full bg-white/90 backdrop-blur-md border border-[#141311]/15 text-[#141311] hover:border-[#FF7700] hover:text-[#FF7700] shadow-md flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="d2c-pdp-carousel-next"
                aria-label="Next slide"
                onClick={() => {
                  scrollToSlide(computeWrappedSlideIndex(activeSlide, gallerySlides.length, 1), true);
                }}
                className="pointer-events-auto w-11 h-11 lg:w-10 lg:h-10 rounded-full bg-white/90 backdrop-blur-md border border-[#141311]/15 text-[#141311] hover:border-[#FF7700] hover:text-[#FF7700] shadow-md flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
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
                      ? 'flex-[0_0_90vw] sm:flex-[0_0_62vw] md:flex-[0_0_44vw] lg:flex-[0_0_41vw]'
                      : 'flex-[0_0_82vw] sm:flex-[0_0_52vw] md:flex-[0_0_38vw] lg:flex-[0_0_35vw]'
                  } h-[48dvh] sm:h-[58dvh] lg:h-[calc(100dvh-4rem)] min-h-[240px] max-h-[820px]`}
                >
                  <Image
                    src={slide.src}
                    alt={slide.alt}
                    fill
                    priority={idx === 0}
                    loading={idx === 0 ? 'eager' : 'lazy'}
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
                      ? 'flex-[0_0_90vw] sm:flex-[0_0_62vw] md:flex-[0_0_44vw] lg:flex-[0_0_41vw]'
                      : 'flex-[0_0_82vw] sm:flex-[0_0_52vw] md:flex-[0_0_38vw] lg:flex-[0_0_35vw]'
                  } h-[48dvh] sm:h-[58dvh] lg:h-[calc(100dvh-4rem)] min-h-[240px] max-h-[820px]`}
                >
                  <Image
                    src={slide.src}
                    alt=""
                    fill
                    loading="lazy"
                    sizes="(min-width: 1024px) 41vw, 88vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>

            <p className="sr-only" role="status" aria-live="polite">
              {statusAnnouncement}
            </p>

            {/* Centered slide marker pills (visible on touch, hover/focus on desktop) */}
            <div className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex items-center justify-center opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/gallery:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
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

          {/* Foreground Sheet Layer: glides up over the sticky photo gallery as the customer scrolls */}
          <div
            data-testid="d2c-pdp-sheet"
            className="relative z-20 bg-white rounded-t-2xl lg:rounded-none shadow-[0_-18px_48px_rgba(20,19,17,0.12)]"
          >
          {/* Mobile header strip (< lg) owns the sole semantic <h1> when desktop sticky bar is inactive */}
          {!isDesktopLg ? (
            <div className="lg:hidden px-5 sm:px-8 pt-4 pb-3 border-b border-[#e6e3dd] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#FF7700] font-semibold truncate">
                  {product.rangeLabel} · {product.materialFamily}
                </p>
                <h1
                  tabIndex={-1}
                  data-d2c-page-heading="true"
                  className="text-[22px] sm:text-[26px] font-medium tracking-[-0.025em] leading-tight text-[#141311] truncate focus:outline-none"
                >
                  {product.name}
                </h1>
              </div>
              <p className="text-[17px] font-semibold text-[#141311] shrink-0 tabular-nums">
                <CountUpPrice value={hybridConfig.configuredPriceInr} />
              </p>
            </div>
          ) : null}

          {/* Sticky Purchase Bar on lg+ (hidden on < lg in favor of fixed mobile bottom bar) */}
          <div
            data-testid="d2c-pdp-sticky-bar"
            className="hidden lg:block sticky top-[var(--d2c-nav-h,64px)] h-14 sm:h-16 transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-40 bg-white border-y border-[#e6e3dd] shadow-[0_1px_0_rgba(20,19,17,0.05)] px-5 sm:px-8 lg:px-12"
          >
            <div className="max-w-[1360px] mx-auto h-full flex items-center justify-between gap-4">
              {isDesktopLg ? (
                <h1
                  tabIndex={-1}
                  data-d2c-page-heading="true"
                  className="text-[18px] sm:text-[22px] font-medium tracking-[-0.025em] truncate focus:outline-none"
                >
                  {product.name}
                </h1>
              ) : (
                <span className="text-[18px] sm:text-[22px] font-medium tracking-[-0.025em] truncate">
                  {product.name}
                </span>
              )}

              {/* Center swatch quick-select & live dispatch pill */}
              <div className="hidden md:flex items-center gap-3 text-[13px] text-[#141311]">
                <span
                  className="w-5 h-5 rounded-sm overflow-hidden border border-black/15 shrink-0"
                  style={{ backgroundColor: hybridConfig.activeHex }}
                >
                  {fabricMode === 'studio' ? (
                    <DrapedMaterialSample
                      hex={activeFabric.hex}
                      family={activeFabric.family}
                      variant="chip"
                    />
                  ) : null}
                </span>
                <label htmlFor="d2c-pdp-swatch-select" className="sr-only">
                  Select material finish
                </label>
                <div className="relative">
                  <select
                    id="d2c-pdp-swatch-select"
                    value={fabricMode === 'studio' ? String(activeIdx) : 'custom'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'custom') return;
                      setFabricMode('studio');
                      selectSwatch(product.id, Number(val));
                    }}
                    className="appearance-none bg-transparent pr-6 py-1 text-[13px] cursor-pointer focus:outline-none max-w-[210px] truncate"
                  >
                    {fabricMode !== 'studio' ? (
                      <option value="custom">{hybridConfig.activeSwatchName}</option>
                    ) : null}
                    {product.fabricGallery.map((f, idx) => (
                      <option key={f.name} value={String(idx)}>
                        {f.family} · {f.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[#726d64]" aria-hidden="true" />
                </div>
                <button
                  type="button"
                  data-testid="d2c-sticky-customize-jump"
                  onClick={() => {
                    const sheetEl = document.querySelector<HTMLElement>('[data-testid="d2c-pdp-sheet"]');
                    if (sheetEl) {
                      window.dispatchEvent(new CustomEvent('df-d2c-hide-navbar'));
                      const sheetTop = Math.round(sheetEl.getBoundingClientRect().top + window.scrollY);
                      window.scrollTo({ top: Math.max(0, sheetTop), behavior: 'smooth' });
                      return;
                    }
                    document
                      .getElementById('d2c-pdp-customizer')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#e6e3dd] hover:border-[#141311] bg-[#FAF8F5] text-[12px] font-medium text-[#141311] cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7700]" aria-hidden="true" />
                  <span>Customize</span>
                </button>
              </div>

              <button
                type="button"
                data-testid="d2c-pdp-add-to-cart"
                onClick={(e) => handlePdpAddToBag(e.currentTarget)}
                className="h-11 sm:h-12 px-6 sm:px-9 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] sm:text-[13px] font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors shrink-0 whitespace-nowrap"
              >
                Add to cart · <CountUpPrice value={hybridConfig.configuredPriceInr} tone="light" />
              </button>
            </div>
          </div>

          {/* Lower 3-Column Lujo PDP Body + StageCraftOverlay joinery callouts */}
          <section
            id="d2c-pdp-customizer"
            className="scroll-mt-16 max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 pt-4 pb-8 sm:pt-5 sm:pb-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start"
          >
            {/* Left column (below live preview on < lg, pinned sticky left column on lg+) */}
            <div
              data-testid="d2c-pdp-left-col"
              className="order-2 lg:order-none lg:col-span-3 space-y-3 lg:sticky lg:top-[calc(var(--d2c-nav-h,64px)+4.75rem)] lg:self-start"
            >
              <div className="space-y-2">
                <p className="hidden lg:block text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                  {product.rangeLabel} · {product.materialFamily}
                </p>
                <p className="text-[14px] leading-snug text-[#4b4842]">{product.tagline}</p>

                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <p className="text-[23px] font-semibold tracking-[-0.02em]" data-testid="d2c-pdp-live-price">
                    <CountUpPrice value={hybridConfig.configuredPriceInr} />
                  </p>
                  <s className="text-[13px] text-[#726d64]">{formatInr(hybridConfig.mrpPriceInr)}</s>
                  <span className="text-[12px] font-semibold text-[#27AE60]">
                    {hybridConfig.discountPct}% off · Incl. 18% GST
                  </span>
                </div>

                {/* Early upfront shipping & delivered estimate */}
                <p
                  data-testid="d2c-pdp-shipping-estimate"
                  className="text-[12px] text-[#4b4842] tabular-nums"
                >
                  Shipping:{' '}
                  <strong className={estimatedShippingInr === 0 ? 'text-[#27AE60]' : 'text-[#141311]'}>
                    {estimatedShippingInr === 0 ? 'Free' : formatInr(estimatedShippingInr)}
                  </strong>{' '}
                  (free above {formatInr(FREE_DELIVERY_THRESHOLD_INR)}) · Total est.{' '}
                  <strong className="text-[#141311]">{formatInr(estimatedOrderTotalInr)}</strong>
                </p>

                  {/* Made-to-order status line (zero misleading stock claims or redundant links) */}
                  <span
                    data-testid="d2c-pdp-dispatch-badge"
                    className="inline-flex items-center gap-1.5 self-start text-[12px] font-medium text-[#4b4842]"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#141311]" aria-hidden="true" />
                    <span>{hybridConfig.dispatchLabel}</span>
                  </span>
                  <span data-testid="d2c-pdp-sku" className="sr-only">
                    {hybridConfig.sku}
                  </span>

                <ul className="space-y-1 text-[13px] leading-snug text-[#4b4842] list-disc pl-4 marker:text-[#141311] pt-0.5">
                  {product.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="text-[12px] text-[#726d64]" data-testid="d2c-pdp-dims-label">
                  {hybridConfig.dimensionsText}
                </p>
              </div>

              <div className="space-y-1.5 pt-2.5 border-t border-[#e6e3dd]">
                <p className="text-[13px] font-medium">Pairs well with</p>
                <div className="space-y-1">
                  {pairsWellWith.map((item) => (
                    <Link
                      key={item.id}
                      href={`/showcase/products/${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateWithOrigin(`/showcase/products/${item.id}`, e.currentTarget, item.id);
                      }}
                      className="flex items-center gap-2.5 py-1 hover:bg-[#f7f6f4]/70 rounded-lg px-1.5 -mx-1.5 transition-colors"
                    >
                      <div className="relative w-11 h-11 shrink-0 bg-transparent">
                        <Image src={item.image} alt={item.name} fill sizes="44px" className="object-contain p-1 df-ph-multiply" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium truncate">{item.name}</p>
                        <CountUpPrice value={item.numericPrice} className="text-[11.5px]" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Center column: Live PRODUCT / FABRIC / WOOD preview (first on mobile, height-guarded sticky on portrait phones) */}
            <div className="order-1 lg:order-none lg:col-span-5 sticky top-[var(--d2c-nav-h,64px)] [@media(max-height:599px)]:static lg:top-[calc(var(--d2c-nav-h,64px)+4.75rem)] z-30 lg:z-auto lg:self-start bg-white pb-2 lg:pb-0 space-y-2">
              <div
                data-testid="d2c-pdp-craft-stage"
                className="relative aspect-[4/2.8] sm:aspect-[4/3.4] max-h-[235px] sm:max-h-[320px] lg:aspect-auto lg:h-[calc(100dvh-12.5rem)] lg:min-h-[320px] lg:max-h-[460px] w-full bg-white overflow-hidden"
              >
                <div className="absolute top-1.5 left-0 sm:top-3 sm:left-3 z-20 inline-flex items-center bg-white/95 backdrop-blur-sm p-0.5 rounded-sm border border-[#e6e3dd] shadow-xs">
                  <button
                    type="button"
                    data-testid="d2c-pdp-toggle-product"
                    aria-pressed={stageMode === 'product'}
                    onClick={() => setStageMode('product')}
                    className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 text-[11px] uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                      stageMode === 'product'
                        ? 'bg-[#141311] text-white font-medium'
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
                    className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 text-[11px] uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                      stageMode === 'fabric'
                        ? 'bg-[#141311] text-white font-medium'
                        : 'text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    Fabric
                  </button>
                  <button
                    type="button"
                    data-testid="d2c-pdp-toggle-craft"
                    aria-pressed={stageMode === 'craft'}
                    onClick={() => setStageMode('craft')}
                    className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 text-[11px] uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                      stageMode === 'craft'
                        ? 'bg-[#141311] text-white font-medium'
                        : 'text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    Wood &amp; Core
                  </button>
                </div>

                {hybridConfig.shownAsNote && stageMode === 'product' ? (
                  <div
                    data-testid="d2c-pdp-shown-chip"
                    className="absolute right-0 top-1.5 sm:top-auto sm:right-3 sm:bottom-3 z-20 max-w-[46%] sm:max-w-[68%] inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/95 border border-[#e6e3dd] text-[10.5px] sm:text-[11px] font-medium text-[#141311] shadow-xs"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: hybridConfig.activeHex }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{hybridConfig.shownAsNote}</span>
                  </div>
                ) : null}

                <div
                  className={`absolute inset-6 sm:inset-10 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    stageMode === 'product'
                      ? 'opacity-100 scale-100'
                      : 'opacity-0 scale-[0.97] pointer-events-none'
                  }`}
                >
                  <LiveProductPreview
                    src={hybridConfig.variantImage || activeFabric.image || product.image}
                    alt={`${product.name} in ${hybridConfig.activeSwatchName}`}
                    tintHex={hybridConfig.activeHex}
                    applyLiveTint={hybridConfig.needsLiveTint}
                    isCalico={fabricMode === 'own'}
                    mirrorImage={hybridConfig.mirrorImage}
                    sizeScale={
                      hybridConfig.size.shape === '2s'
                        ? 0.93
                        : hybridConfig.size.shape === '4s'
                          ? 1.05
                          : hybridConfig.size.shape === 'l'
                            ? 1.07
                            : 1
                    }
                    dimensionsText={hybridConfig.dimensionsText}
                    frameLabel={activeFrame.name}
                    frameHex={activeFrame.hex}
                    cushionLabel={capabilities.hasCushions ? cushionFeel.name : undefined}
                    showLiveSpecs={false}
                    transitionKey={`${sizeId}-${chaiseSide}-${weaveStyleIdx}-${ropeColorIdx}-${frameIdx}-${cushionIdx}`}
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    onAspectMeasured={setMeasuredAspect}
                    className="object-contain"
                  />
                  {product.callouts.length > 0 ? (
                    <StageCraftOverlay
                      title={product.name}
                      callouts={product.callouts}
                      sketchSrc={product.sketchSrc}
                      imageAspect={measuredAspect ?? product.imageAspect ?? 1.6}
                      scale={1}
                      onActiveChange={setActiveCallout}
                      hudClassName="max-sm:!-left-6 max-sm:!-bottom-2 sm:!-left-5 sm:!-bottom-5"
                    />
                  ) : null}
                </div>

                <div
                  className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    stageMode === 'fabric'
                      ? 'opacity-100 scale-100'
                      : 'opacity-0 scale-[0.985] pointer-events-none'
                  }`}
                >
                  <DrapedMaterialSample
                    hex={hybridConfig.activeHex}
                    family={hybridConfig.activeCatalogue?.typeLabel ?? activeFabric.family}
                    name={hybridConfig.activeSwatchName}
                    variant="stage"
                  />
                  <div className="absolute left-4 bottom-4 px-3.5 py-2 rounded-full bg-white/95 border border-[#e6e3dd] text-[#141311] text-[12px] font-medium shadow-sm">
                    {hybridConfig.activeCatalogue
                      ? `${hybridConfig.activeSwatchName} · ${hybridConfig.activeCatalogue.martindale}`
                      : `${hybridConfig.activeSwatchName} · ${activeFabric.family}`}
                  </div>
                </div>

                <div
                  data-testid="d2c-pdp-craft-panel"
                  className={`absolute inset-0 bg-[#FAF8F5] pt-16 px-4 pb-4 sm:px-5 sm:pb-5 grid ${
                    capabilities.hasCushions ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                  } gap-3 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    stageMode === 'craft'
                      ? 'opacity-100 scale-100'
                      : 'opacity-0 scale-[0.985] pointer-events-none'
                  }`}
                >
                  <div className="rounded-xl bg-white border border-[#e6e3dd] overflow-hidden flex flex-col">
                    <div className="relative flex-1 min-h-[120px] bg-[#eeece8] overflow-hidden">
                      <Image
                        src="/showcase/cutaways/frame-hardwood.jpg"
                        alt={`${activeFrame.name} structural frame preview`}
                        fill
                        sizes="320px"
                        className="object-cover transition-transform duration-300"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 mix-blend-multiply opacity-45 transition-colors duration-300"
                        style={{ backgroundColor: activeFrame.hex }}
                      />
                      <span className="absolute left-2.5 bottom-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-[#e6e3dd] text-[10.5px] font-semibold text-[#141311]">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: activeFrame.hex }}
                        />
                        {activeFrame.name}
                      </span>
                    </div>
                    <div className="p-3 space-y-0.5">
                      <p className="text-[10.5px] uppercase tracking-[0.08em] text-[#726d64]">
                        {capabilities.frameSectionLabel}
                      </p>
                      <p className="text-[12px] text-[#4b4842] line-clamp-2">
                        {activeFrame.finishKind === 'wood'
                          ? 'Kiln-dried solid timber sealed in matte architectural oil'
                          : 'Architectural UV-resistant matte powder coat over aluminum'}
                      </p>
                    </div>
                  </div>

                  {capabilities.hasCushions ? (
                    <div className="rounded-xl bg-white border border-[#e6e3dd] overflow-hidden flex flex-col">
                      <div className="relative flex-1 min-h-[120px] bg-[#eeece8] overflow-hidden">
                        <Image
                          src="/showcase/cutaways/foam-triple-density.jpg"
                          alt={`${cushionFeel.name} cushion core cutaway`}
                          fill
                          sizes="320px"
                          className="object-cover"
                        />
                        <span className="absolute left-2.5 bottom-2.5 px-2.5 py-1 rounded-full bg-[#141311] text-white text-[10.5px] font-semibold">
                          Firmness {cushionFeel.comfortFirmness}/5
                        </span>
                      </div>
                      <div className="p-3 space-y-1.5">
                        <p className="text-[10.5px] uppercase tracking-[0.08em] text-[#726d64]">
                          {cushionFeel.name}
                        </p>
                        <p className="text-[12px] text-[#4b4842] line-clamp-2">
                          {cushionFeel.detail} · {cushionFeel.drainageSpeed}
                        </p>
                        <div className="grid grid-cols-5 gap-1 pt-0.5" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span
                              key={n}
                              className={`h-1.5 rounded-full ${
                                n <= cushionFeel.comfortFirmness ? 'bg-[#141311]' : 'bg-[#e6e3dd]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <StageCraftMobileCard
                callout={stageMode === 'product' ? activeCallout : null}
                onDismiss={() => setActiveCallout(null)}
              />

              {/* Quiet Live Spec Summary Strip anchoring the sticky preview stage (visible on all screens) */}
              <div
                data-testid="d2c-pdp-live-spec-strip"
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#e6e3dd] text-[11px] sm:text-[11.5px] text-[#4b4842]"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium text-[#141311]">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: activeFrame.hex }}
                  />
                  <span className="truncate">
                    {hybridConfig.size.shortLabel} · {hybridConfig.activeSwatchName} · {activeFrame.name}
                    {capabilities.hasCushions ? ` · ${cushionFeel.name}` : ''}
                  </span>
                </span>
                <span className="text-[#726d64] shrink-0 font-mono text-[10.5px] tabular-nums">
                  {hybridConfig.dimensionsText}
                </span>
              </div>
            </div>

            {/* Right column: Single Clear Linear 1-2-3 Configurator Card (zero hidden tabs) */}
            <div id="d2c-pdp-customizer-panel" className="order-3 lg:order-none lg:col-span-4 scroll-mt-16">
              <div className="bg-[#FAF8F5] border border-[#e6e3dd] divide-y divide-[#e6e3dd]">
                {/* Header */}
                <div className="px-5 py-3.5 flex items-center justify-between gap-2 bg-white">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#141311]">
                      Customize {product.name}
                    </h2>
                    <p className="text-[11px] text-[#726d64]">
                      Follow steps 1 to 3 below
                    </p>
                  </div>
                  <ConfiguratorHelpPopover
                    title="How customization works"
                    summary="Everything is made to order in 15+ days and installed in your room by our crew."
                    bullets={[
                      'All fabric colors & textures can be zoomed online via the Product / Fabric toggle.',
                      'Dimensions follow Length × Breadth × Height (L × B × H).',
                    ]}
                  />
                </div>

                {/* Step 1: Size */}
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#141311]">
                      <span className="w-5 h-5 rounded-full bg-[#141311] text-white text-[10.5px] flex items-center justify-center">
                        1
                      </span>
                      <span>Choose Size</span>
                    </span>
                    <span className="text-[11.5px] text-[#5c564d] font-medium">
                      {hybridConfig.size.label}
                    </span>
                  </div>

                  <div
                    className={`grid gap-2 ${
                      productSizes.length >= 4
                        ? 'grid-cols-2 sm:grid-cols-4'
                        : productSizes.length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-3'
                    }`}
                  >
                    {productSizes.map((sz) => {
                      const active = sz.id === sizeId;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          data-testid={`d2c-pdp-size-${sz.id}`}
                          aria-pressed={active}
                          onClick={() => setSizeId(sz.id)}
                          className={`group/sz relative px-2 py-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            active
                              ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311] shadow-sm scale-[1.015]'
                              : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311] hover:-translate-y-0.5'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              active ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                          <SizeFootprintGlyph
                            shape={sz.shape}
                            chaiseSide={chaiseSide}
                            active={active}
                          />
                          <span className="text-[11px] font-semibold leading-tight">
                            {sz.shortLabel}
                          </span>
                          <span className="text-[10px] tabular-nums text-[#726d64]">
                            {sz.dims[0]} mm
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {hybridConfig.size.supportsChaiseSide ? (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11.5px] text-[#4b4842]">Chaise side (facing sofa):</span>
                      <div className="inline-flex gap-2">
                        {(['left', 'right'] as const).map((side) => {
                          const active = chaiseSide === side;
                          return (
                            <button
                              key={side}
                              type="button"
                              data-testid={`d2c-pdp-chaise-${side}`}
                              aria-pressed={active}
                              onClick={() => setChaiseSide(side)}
                              className={`pl-3 pr-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer inline-flex items-center gap-1.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                active
                                  ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311] shadow-xs'
                                  : 'bg-white border-[#c7c0b5] text-[#141311] hover:border-[#141311]'
                              }`}
                            >
                              <span>{side === 'left' ? 'Left' : 'Right'}</span>
                              <span
                                aria-hidden="true"
                                className={`w-3.5 h-3.5 rounded-full bg-[#141311] text-white flex items-center justify-center transition-all duration-300 ${
                                  active ? 'opacity-100 scale-100' : 'opacity-0 scale-50 w-0 -ml-1'
                                }`}
                              >
                                <Check className="w-2 h-2" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Step 2: Upholstery / Fabric */}
                <div className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#141311]">
                      <span className="w-5 h-5 rounded-full bg-[#141311] text-white text-[10.5px] flex items-center justify-center">
                        2
                      </span>
                      <span>Choose {capabilities.isTableOrStorage ? 'Finish' : 'Fabric'}</span>
                    </span>
                    <span className="text-[11.5px] text-[#5c564d] font-medium truncate max-w-[160px]">
                      {hybridConfig.activeSwatchName}
                    </span>
                  </div>

                  {/* Clean Unified Swatch Grid */}
                  <div className="grid grid-cols-4 gap-2.5" role="group" aria-label="Color and fabric choices">
                    {product.fabricGallery.map((sw, idx) => {
                      const selected = fabricMode === 'studio' && idx === activeIdx;
                      return (
                        <button
                          key={sw.name}
                          type="button"
                          aria-label={`Select ${sw.name}`}
                          aria-pressed={selected}
                          onClick={() => {
                            setFabricMode('studio');
                            selectSwatch(product.id, idx);
                          }}
                          className="group/sw text-left cursor-pointer space-y-1 focus:outline-none"
                        >
                          <span
                            className={`relative block aspect-square overflow-hidden border transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              selected
                                ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 scale-[1.02]'
                                : 'border-[#c7c0b5] group-hover/sw:border-[#141311] group-hover/sw:scale-[1.02]'
                            }`}
                          >
                            <DrapedMaterialSample hex={sw.hex} family={sw.family} variant="tile" />
                            <span
                              aria-hidden="true"
                              className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                selected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-sm">
                                <Check className="w-2.5 h-2.5" />
                              </span>
                            </span>
                          </span>
                          <span className="block text-[10px] leading-tight text-[#141311] font-medium truncate">
                            {sw.name}
                          </span>
                        </button>
                      );
                    })}

                    {!capabilities.isTableOrStorage &&
                      capabilities.featuredCatalogueSwatches.map((feat) => {
                        const selected =
                          fabricMode === 'catalogue' &&
                          catalogueId === feat.catalogueId &&
                          catalogueShadeCode === feat.shadeCode;
                        return (
                          <button
                            key={feat.shadeCode}
                            type="button"
                            aria-label={`Select ${feat.label} (${feat.sublabel})`}
                            aria-pressed={selected}
                            onClick={() => {
                              setFabricMode('catalogue');
                              setCatalogueId(feat.catalogueId);
                              setCatalogueShadeCode(feat.shadeCode);
                            }}
                            className="group/sw text-left cursor-pointer space-y-1 focus:outline-none"
                          >
                            <span
                              className={`relative block aspect-square overflow-hidden border transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                selected
                                  ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 scale-[1.02]'
                                  : 'border-[#c7c0b5] group-hover/sw:border-[#141311] group-hover/sw:scale-[1.02]'
                              }`}
                            >
                              <DrapedMaterialSample
                                hex={feat.hex}
                                family={capabilities.isOutdoor ? 'Outdoor Acrylic' : 'Boucle'}
                                variant="tile"
                              />
                              <span
                                aria-hidden="true"
                                className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                  selected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                                }`}
                              >
                                <span className="w-4 h-4 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-sm">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                              </span>
                            </span>
                            <span className="block text-[10px] leading-tight text-[#141311] font-medium truncate">
                              {feat.label}
                            </span>
                          </button>
                        );
                      })}
                  </div>

                  {!capabilities.isTableOrStorage ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="d2c-open-fabric-drawer"
                        onClick={() => setFabricDrawerOpen(true)}
                        className="px-3 py-2 rounded-xl border border-[#c7c0b5] bg-white hover:border-[#141311] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="text-[11.5px] font-semibold text-[#141311] block truncate">
                            More Fabrics
                          </span>
                          <span className="text-[10px] text-[#726d64] block truncate">
                            Browse 17 fabric books
                          </span>
                        </div>
                        <BookOpen className="w-4 h-4 text-[#FF7700] shrink-0" aria-hidden="true" />
                      </button>

                      {hybridConfig.supportsOwnFabric ? (
                        <button
                          type="button"
                          data-testid="d2c-pdp-own-fabric-btn"
                          aria-pressed={fabricMode === 'own'}
                          onClick={() => setFabricMode((prev) => (prev === 'own' ? 'studio' : 'own'))}
                          className={`relative px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            fabricMode === 'own'
                              ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311] shadow-xs'
                              : 'border-[#c7c0b5] bg-white hover:border-[#141311] text-[#141311]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-[11.5px] font-semibold block truncate">
                              Own Cloth
                            </span>
                            <span className="text-[10px] block truncate text-[#27AE60] font-medium">
                              Save {formatInr(OWN_FABRIC_CREDIT_INR)}
                            </span>
                          </div>
                          {fabricMode === 'own' ? (
                            <span
                              aria-hidden="true"
                              className="w-4 h-4 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-sm shrink-0 transition-transform duration-300 scale-100"
                            >
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          ) : (
                            <Scissors className="w-4 h-4 shrink-0 text-[#141311]" aria-hidden="true" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {fabricMode === 'own' && hybridConfig.fabricNeedText ? (
                    <div className="rounded-xl bg-white border border-[#c7c0b5] p-3 text-[11.5px] text-[#4b4842] space-y-2">
                      <strong className="text-[#141311] block">{hybridConfig.fabricNeedText}</strong>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            ['send', 'Courier to Workshop'],
                            ['collect', 'Ahmedabad Pickup'],
                          ] as const
                        ).map(([way, label]) => {
                          const active = ownFabricWay === way;
                          return (
                            <button
                              key={way}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setOwnFabricWay(way)}
                              className={`px-2.5 py-2 rounded-lg border text-[11px] font-medium cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-between gap-2 ${
                                active
                                  ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311]'
                                  : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                              }`}
                            >
                              <span>{label}</span>
                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 rounded-full bg-[#141311] text-white flex items-center justify-center shrink-0 transition-all duration-300 ${
                                  active ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                                }`}
                              >
                                <Check className="w-2.5 h-2.5" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Step 3: Always-Visible Weave (if applicable), Timber/Frame & Cushion Feel */}
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#141311]">
                      <span className="w-5 h-5 rounded-full bg-[#141311] text-white text-[10.5px] flex items-center justify-center">
                        3
                      </span>
                      <span>{capabilities.frameTabLabel}</span>
                    </span>
                    <span className="text-[11px] text-[#5c564d]">
                      {activeFrame.name}
                      {capabilities.hasCushions ? ` · ${cushionFeel.name}` : ''}
                    </span>
                  </div>

                  {capabilities.hasWeaveOrRope ? (
                    <div className="space-y-2.5">
                      <span className="text-[11px] uppercase tracking-[0.1em] text-[#726d64] block">
                        Weave &amp; Cord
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
                              className={`relative text-left px-2.5 py-2 rounded-lg border text-[11px] cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                selected
                                  ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311] shadow-xs'
                                  : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-[#141311] text-white flex items-center justify-center transition-all duration-300 ${
                                  selected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                                }`}
                              >
                                <Check className="w-2 h-2" />
                              </span>
                              <span className="font-semibold block pr-4">{st.label}</span>
                              <span className="text-[10px] text-[#726d64]">
                                {st.priceDelta > 0 ? `+${formatInr(st.priceDelta)}` : 'Included'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        {ROPE_WEAVE_COLORS.map((rc, idx) => {
                          const selected = idx === ropeColorIdx;
                          return (
                            <button
                              key={rc.id}
                              type="button"
                              data-df-compact="true"
                              aria-label={`Select rope color ${rc.name}`}
                              aria-pressed={selected}
                              onClick={() => setRopeColorIdx(idx)}
                              className={`relative w-8 h-8 rounded-full overflow-hidden border cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                selected
                                  ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 scale-105'
                                  : 'border-[#c7c0b5] hover:scale-105'
                              }`}
                            >
                              <DrapedMaterialSample hex={rc.hex} family="Star Rope" variant="chip" />
                              <span
                                aria-hidden="true"
                                className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${
                                  selected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                                }`}
                              >
                                <span className="w-3.5 h-3.5 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-sm">
                                  <Check className="w-2 h-2" />
                                </span>
                              </span>
                            </button>
                          );
                        })}
                        <span className="text-[11px] text-[#5c564d] ml-1">{ropeColor.name}</span>
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <span className="text-[11px] uppercase tracking-[0.1em] text-[#726d64] block">
                      {capabilities.frameSectionLabel}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {capabilities.allowedFrameIndices.map((idx) => {
                        const fr = FRAME_FINISH_OPTIONS[idx];
                        if (!fr) return null;
                        const selected = idx === frameIdx;
                        const delta =
                          idx !== capabilities.allowedFrameIndices[0] ? (fr.priceDelta ?? 0) : 0;
                        return (
                          <button
                            key={fr.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setFrameIdx(idx)}
                            className={`px-3 py-1.5 rounded-full border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              selected
                                ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311] shadow-xs'
                                : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: fr.hex }}
                            />
                            <span>{fr.name}</span>
                            {delta > 0 ? (
                              <span className="text-[10px] text-[#726d64]">
                                +{formatInr(delta)}
                              </span>
                            ) : null}
                            {selected ? (
                              <span
                                aria-hidden="true"
                                className="w-3.5 h-3.5 rounded-full bg-[#141311] text-white flex items-center justify-center shrink-0"
                              >
                                <Check className="w-2 h-2" />
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {capabilities.hasCushions ? (
                    <div className="space-y-2">
                      <span className="text-[11px] uppercase tracking-[0.1em] text-[#726d64] block">
                        Seat Cushion Feel
                      </span>
                      <div
                        className="grid grid-cols-2 gap-2"
                        role="radiogroup"
                        aria-label="Seat cushion feel"
                      >
                        {capabilities.allowedCushionIndices.map((idx) => {
                          const cp = CUSHION_PROFILE_OPTIONS[idx];
                          if (!cp) return null;
                          const selected = idx === cushionIdx;
                          const delta =
                            idx !== capabilities.allowedCushionIndices[0] ? cp.priceDelta : 0;
                          return (
                            <button
                              key={cp.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => setCushionIdx(idx)}
                              className={`relative text-left px-3 py-2.5 rounded-xl border transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer space-y-1 ${
                                selected
                                  ? 'border-[#141311] ring-2 ring-[#141311] ring-offset-1 bg-[#FAF8F5] text-[#141311] shadow-xs'
                                  : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[12px] font-semibold">{cp.name}</span>
                                <span
                                  aria-hidden="true"
                                  className={`w-4 h-4 rounded-full bg-[#141311] text-white flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 ${
                                    selected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                                  }`}
                                >
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                              </div>
                              <span className="block text-[10.5px] text-[#5c564d]">
                                {delta > 0 ? `+${formatInr(delta)}` : 'Included'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Live Visual Preview Cards for Timber/Chassis & Cushion Core (click to inspect large on stage) */}
                  <div
                    data-testid="d2c-step3-live-previews"
                    className={`grid gap-2 ${capabilities.hasCushions ? 'grid-cols-2' : 'grid-cols-1'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setStageMode('craft')}
                      className="group text-left rounded-xl bg-white border border-[#c7c0b5] hover:border-[#141311] p-2 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <span className="relative w-11 h-11 rounded-lg overflow-hidden border border-black/10 shrink-0 bg-[#eeece8]">
                        <Image
                          src="/showcase/cutaways/frame-hardwood.jpg"
                          alt={activeFrame.name}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 mix-blend-multiply opacity-45 transition-colors duration-300"
                          style={{ backgroundColor: activeFrame.hex }}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[9.5px] uppercase tracking-[0.08em] text-[#726d64]">
                          Frame Preview
                        </span>
                        <span className="block text-[11px] font-semibold text-[#141311] truncate">
                          {activeFrame.name}
                        </span>
                        <span className="block text-[10px] text-[#FF7700] group-hover:underline">
                          Zoom cutaway →
                        </span>
                      </span>
                    </button>

                    {capabilities.hasCushions ? (
                      <button
                        type="button"
                        onClick={() => setStageMode('craft')}
                        className="group text-left rounded-xl bg-white border border-[#c7c0b5] hover:border-[#141311] p-2 flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <span className="relative w-11 h-11 rounded-lg overflow-hidden border border-black/10 shrink-0 bg-[#eeece8]">
                          <Image
                            src="/showcase/cutaways/foam-triple-density.jpg"
                            alt={cushionFeel.name}
                            fill
                            sizes="44px"
                            className="object-cover"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[9.5px] uppercase tracking-[0.08em] text-[#726d64]">
                            Firmness {cushionFeel.comfortFirmness}/5
                          </span>
                          <span className="block text-[11px] font-semibold text-[#141311] truncate">
                            {cushionFeel.name}
                          </span>
                          <span className="block text-[10px] text-[#FF7700] group-hover:underline">
                            Zoom core →
                          </span>
                        </span>
                      </button>
                    ) : null}
                  </div>

                  {hybridConfig.warnings.length > 0 ? (
                    <div
                      data-testid="d2c-pdp-compatibility-warning"
                      className="rounded-xl border border-[#E74C3C]/35 bg-[#E74C3C]/8 px-3 py-2.5 text-[11.5px] text-[#E74C3C] flex items-start gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-0.5">
                        {hybridConfig.warnings.map((w) => (
                          <p key={w.field}>{w.message}</p>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Delivery Check + Clean Summary + Primary CTA */}
                <div className="p-5 bg-white space-y-3.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="d2c-pdp-pincode" className="text-[11.5px] font-semibold flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#FF7700]" aria-hidden="true" />
                        <span>Check Delivery Pincode</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[
                          { pin: '380015', city: 'Ahmedabad' },
                          { pin: '400001', city: 'Mumbai' },
                        ].map((preset) => (
                          <button
                            key={preset.pin}
                            type="button"
                            onClick={() => {
                              setPincodeInput(preset.pin);
                              checkLivePincode(preset.pin);
                            }}
                            className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#c7c0b5] hover:border-[#141311] text-[#141311] cursor-pointer"
                          >
                            {preset.city}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        id="d2c-pdp-pincode"
                        data-testid="d2c-pdp-pincode-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        maxLength={6}
                        value={pincodeInput}
                        onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') checkLivePincode(pincodeInput);
                        }}
                        aria-invalid={pincodeResult ? !pincodeResult.validFormat : undefined}
                        placeholder="6-digit pincode"
                        className="flex-1 min-w-0 min-h-[44px] h-11 sm:h-10 px-3.5 rounded-full bg-[#FAF8F5] border border-[#c7c0b5] text-base sm:text-[13px] focus:outline-none focus:border-[#141311]"
                      />
                      <button
                        type="button"
                        data-testid="d2c-pdp-pincode-check"
                        disabled={checkingPincode}
                        onClick={() => checkLivePincode(pincodeInput)}
                        className="min-h-[44px] px-4 h-11 sm:h-10 rounded-full bg-[#141311] hover:bg-black disabled:opacity-50 text-white text-[11.5px] font-medium cursor-pointer transition-colors df-squash-press"
                      >
                        {checkingPincode ? '...' : 'Check'}
                      </button>
                    </div>

                    {pincodeResult ? (
                      <p
                        data-testid="d2c-pdp-pincode-status"
                        className={`text-[11.5px] font-medium flex items-center gap-1.5 ${
                          !pincodeResult.validFormat || !pincodeResult.serviceable
                            ? 'text-[#E74C3C]'
                            : 'text-[#27AE60]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            !pincodeResult.validFormat || !pincodeResult.serviceable
                              ? 'bg-[#E74C3C]'
                              : 'bg-[#27AE60]'
                          }`}
                        />
                        <span>{pincodeResult.message}</span>
                      </p>
                    ) : null}
                  </div>

                  <p className="text-[12px] text-[#5c564d]" data-testid="d2c-pdp-config-summary">
                    <CipherText
                      text={fullConfigLabel}
                      triggerKey={`${product.id}-${hybridConfig.sku}`}
                      durationMs={200}
                    />
                  </p>

                  <div className="flex items-center justify-between text-[12px] text-[#4b4842] pt-1 border-t border-[#efece6] tabular-nums">
                    <span>
                      {estimatedShippingInr === 0 ? 'Shipping free' : 'Standard delivery'}
                    </span>
                    <strong className="text-[#141311]">
                      {estimatedShippingInr === 0 ? 'FREE' : formatInr(estimatedShippingInr)} · Total {formatInr(estimatedOrderTotalInr)}
                    </strong>
                  </div>

                  {/* Secondary inline confirmation button (one #FF7700 CTA owned by pinned sticky/bottom bar) */}
                  <button
                    type="button"
                    onClick={(e) => handlePdpAddToBag(e.currentTarget)}
                    className="w-full min-h-[44px] h-11 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[12.5px] font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors df-squash-press"
                  >
                    Add to cart · <CountUpPrice value={hybridConfig.configuredPriceInr} tone="light" />
                  </button>

                  {/* Calm 3-line Buyer Assurance Micro-Strip */}
                  <ul
                    data-testid="d2c-pdp-order-assurances"
                    className="pt-1 space-y-1.5 text-[11.5px] text-[#5c564d]"
                  >
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#27AE60] shrink-0" aria-hidden="true" />
                      <span>5-year frame &amp; weld warranty with batch QC plaque</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#27AE60] shrink-0" aria-hidden="true" />
                      <span>In-room crew placement &amp; assembly across India</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#27AE60] shrink-0" aria-hidden="true" />
                      <span>GST tax invoice &amp; architect trade pricing available</span>
                    </li>
                    <li className="pt-1">
                      <Link
                        href="/showcase/about"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          navigateWithOrigin('/showcase/about', e.currentTarget);
                        }}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#141311] border-b border-[#141311]/40 hover:border-[#FF7700] hover:text-[#FF7700] transition-colors"
                      >
                        Explore more about us &rarr;
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Scroll-sequenced Specs accordions: open/close one-by-one on tall desktop, flat interactive on compact */}
              <div
                ref={accordionsTrackRef}
                data-testid="d2c-pdp-accordions-track"
                className={compactStage ? 'relative' : 'relative lg:min-h-[135vh]'}
              >
                <div className="lg:sticky lg:top-[calc(var(--d2c-nav-h,64px)+5rem)] pt-2">
                  <div className="border-t border-[#e6e3dd] divide-y divide-[#e6e3dd] bg-white">
                    {accordions.map((acc) => {
                      const isOpen = openAccordion === acc.id;
                      return (
                        <div key={acc.id}>
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => {
                              accordionManualLockYRef.current = window.scrollY;
                              setOpenAccordion(isOpen ? null : acc.id);
                            }}
                            className="w-full py-3.5 flex items-center justify-between text-[14px] text-[#141311] hover:text-[#FF7700] cursor-pointer transition-colors"
                          >
                            <span className={isOpen ? 'font-medium text-[#141311]' : ''}>
                              {acc.title}
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#726d64] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                isOpen ? 'rotate-180 text-[#FF7700]' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                          <div
                            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <p className="pb-4 text-[13px] leading-relaxed text-[#4b4842]">
                                {acc.body}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Phase 1: Lujo-Style Interactive Craft Pillars Showcase */}
          <PdpCraftPillarsSection product={product} capabilities={capabilities} />

          {/* What's Inside architectural cutaway strip + Component Warranty Matrix */}
          <section
            aria-label="What is inside"
            className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 pb-12 pt-10"
          >
            <div className="border-t border-[#e6e3dd] pt-8 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="text-[20px] sm:text-[24px] font-medium tracking-[-0.02em]">
                  What&apos;s inside this build
                </h2>
                <Link
                  href="/showcase/about"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    navigateWithOrigin('/showcase/about', e.currentTarget);
                  }}
                  className="text-[12px] text-[#5c564d] hover:text-[#FF7700] transition-colors border-b border-transparent hover:border-[#FF7700]"
                >
                  Crafted in our Ahmedabad &amp; Pithampur workshops · Explore about us &rarr;
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#e6e3dd] overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] w-full bg-[#eeece8]">
                    <Image
                      src="/showcase/cutaways/frame-hardwood.jpg"
                      alt="Structural timber and suspension joinery"
                      fill
                      sizes="(min-width: 768px) 30vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#726d64]">
                      01 · {capabilities.frameSectionLabel}
                    </span>
                    <p className="text-[14px] font-semibold text-[#141311]">{activeFrame.name}</p>
                    <p className="text-[12.5px] text-[#4b4842]">{product.materials}</p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF8F5] border border-[#e6e3dd] overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] w-full bg-[#eeece8]">
                    <Image
                      src="/showcase/cutaways/foam-triple-density.jpg"
                      alt="Triple-density high-resilience cushion foam cutaway"
                      fill
                      sizes="(min-width: 768px) 30vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#726d64]">
                      {capabilities.hasCushions ? '02 · Comfort Core' : '02 · Edge & Joinery'}
                    </span>
                    <p className="text-[14px] font-semibold text-[#141311]">
                      {capabilities.hasCushions ? cushionFeel.name : 'Kiln-Seasoned Joinery'}
                    </p>
                    <p className="text-[12.5px] text-[#4b4842]">
                      {capabilities.hasCushions
                        ? `${cushionFeel.detail} · ${cushionFeel.drainageSpeed}`
                        : 'Bullnosed edge profile & structural cage reinforcement'}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF8F5] border border-[#e6e3dd] overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] w-full bg-[#eeece8]">
                    <Image
                      src="/showcase/cutaways/stitch-boucle-seam.jpg"
                      alt="Tailored upholstery French seam craftsmanship"
                      fill
                      sizes="(min-width: 768px) 30vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#726d64]">
                      03 · Surface Tailoring
                    </span>
                    <p className="text-[14px] font-semibold text-[#141311]">
                      {hybridConfig.activeSwatchName}
                    </p>
                    <p className="text-[12.5px] text-[#4b4842]">
                      {hybridConfig.activeCatalogue
                        ? `${hybridConfig.activeCatalogue.martindale} · ${hybridConfig.activeCatalogue.weatherSpec}`
                        : capabilities.hasWeaveOrRope
                          ? `${weaveStyle.label} (${ropeColor.name}) · ${product.weatherRating}`
                          : product.weatherRating}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Architectural 2-column Dimensions section under product photo */}
          <ProductDimensionsSection
            product={product}
            overrideDimensions={hybridConfig.dimensionsText}
            pieceCount={hybridConfig.size.pieceCount}
            pieceSummary={hybridConfig.size.pieceSummary}
            doorwayMinMm={hybridConfig.doorwayMinMm}
          />

          {/* Redesigned 2-Pane Material Studio Overlay for 17 Fabric Books */}
          <FabricLibraryDrawer
            open={fabricDrawerOpen}
            product={product}
            previewImageSrc={hybridConfig.variantImage || activeFabric.image || product.image}
            previewTintHex={hybridConfig.activeHex}
            previewNeedsTint={hybridConfig.needsLiveTint}
            previewMirrorImage={hybridConfig.mirrorImage}
            previewLabel={hybridConfig.activeSwatchName}
            previewHex={hybridConfig.activeHex}
            previewFamily={hybridConfig.activeCatalogue?.typeLabel ?? activeFabric.family}
            previewBookName={hybridConfig.activeCatalogue?.label ?? 'Studio Finish'}
            previewRubs={hybridConfig.activeCatalogue?.martindale ?? '45,000+ rubs'}
            previewCare={
              hybridConfig.activeCatalogue?.careNote ??
              'Vacuum softly weekly; blot spills gently with a damp cloth.'
            }
            previewDeltaInr={hybridConfig.activeCatalogue?.priceDelta ?? 0}
            previewPriceInr={hybridConfig.configuredPriceInr}
            fabricMode={fabricMode}
            selectedCatalogueId={catalogueId}
            selectedShadeCode={catalogueShadeCode}
            onSelectCatalogueShade={(catId, shadeCode) => {
              setFabricMode('catalogue');
              setCatalogueId(catId);
              setCatalogueShadeCode(shadeCode);
            }}
            onClose={() => setFabricDrawerOpen(false)}
          />

          <ProductReviewsAndWishlist slug={product.id} productName={product.name} />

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
          </div>
      </main>

      <div className="relative z-20 bg-white">
        <D2cFooter />
      </div>

      {/* Pinned mobile bottom CTA bar (< lg): single #FF7700 CTA with early total */}
      <div
        data-testid="d2c-pdp-mobile-bottom-bar"
        className="lg:hidden fixed inset-x-0 bottom-0 z-45 bg-white/95 backdrop-blur-md border-t border-[#e6e3dd] px-5 pt-2.5 df-safe-bottom shadow-[0_-8px_24px_rgba(20,19,17,0.08)]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#726d64] truncate">
              {estimatedShippingInr === 0 ? 'Free shipping' : `+ ${formatInr(estimatedShippingInr)} shipping`} · Incl. GST
            </p>
            <p className="text-[16px] font-semibold text-[#141311] tabular-nums">
              <CountUpPrice value={estimatedOrderTotalInr} />
            </p>
          </div>
          <button
            type="button"
            data-testid="d2c-pdp-mobile-add-to-cart"
            onClick={(e) => handlePdpAddToBag(e.currentTarget)}
            className="min-h-[44px] h-11 px-5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] shrink-0 whitespace-nowrap df-squash-press cursor-pointer"
          >
            Add to cart · <CountUpPrice value={hybridConfig.configuredPriceInr} tone="light" />
          </button>
        </div>
      </div>
    </div>
  );
}
