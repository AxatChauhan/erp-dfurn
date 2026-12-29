'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import type { ProductCapabilities } from './d2cHybridEngine';
import { D2C_MEDIA } from './d2cMediaManifest';
import { useShowcase } from './ShowcaseContext';
import { useCompactStageLayout } from './usePhoneLayout';

interface CraftProofChapter {
  id: string;
  headline: string;
  body: string;
  specBadge: string;
  image: string;
  alt: string;
}

/**
 * Scroll-Activated PDP Brand Trust & Craft Editorial Section:
 * Positioned cleanly below the sticky navbar + PDP purchase bar so nothing clips at top,
 * pairing a left workshop proof frame + 6-thumbnail rail with D'furn brand-trust chapters on the right.
 */
export function PdpCraftPillarsSection({
  product,
  capabilities,
}: {
  product: D2CProduct;
  capabilities: ProductCapabilities;
}) {
  const { navigateWithOrigin } = useShowcase();
  const compactStage = useCompactStageLayout();
  const trackRef = useRef<HTMLElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const chapters: CraftProofChapter[] = capabilities.isOutdoor
    ? [
        {
          id: 'proportions',
          headline: 'Rust-Proof Outdoor Alloy',
          body: `Sturdy outdoor aluminum frames joined with full welds around ${product.dimensions} proportions for steady, creak-free seating.`,
          specBadge: '±1.0 mm frame accuracy',
          image: D2C_MEDIA.trust.bwTigJoinery,
          alt: 'Craftsperson checking welded frame and solid wood joinery',
        },
        {
          id: 'endure',
          headline: 'Built for Indian Monsoons',
          body: 'Weather-shield powder coats and quick-dry outdoor foam stand up to coastal air, strong sun, and heavy rain.',
          specBadge: '5-Yr Frame Warranty',
          image: D2C_MEDIA.trust.spaceVillaTerrace,
          alt: 'Outdoor terrace lounge seating set in architectural stonework garden',
        },
        {
          id: 'tailored',
          headline: 'Double-Stitched Seams',
          body: 'Strong outdoor stitching and hand-woven cords hold their shape cleanly, with concealed zippers to keep rain out.',
          specBadge: '1-Yr Seam Warranty',
          image: D2C_MEDIA.trust.bwBenchStitching,
          alt: 'Tailor guiding outdoor piping trim under industrial sewing machine',
        },
        {
          id: 'textiles',
          headline: 'Sun-Safe Outdoor Fabrics',
          body: 'Water-repellent, fade-resistant outdoor weaves shed spills and rain easily while feeling soft like indoor fabric.',
          specBadge: '2,000+ hr sun rated',
          image: D2C_MEDIA.rigidity.waterBeading,
          alt: 'Rainwater beading over water-repellent upholstery',
        },
        {
          id: 'choice',
          headline: '14-Point Quality Check',
          body: 'Each custom order completes balance, finish, and weld checks in our workshop and stays tracked against your Order ID.',
          specBadge: 'Workshop QC checked',
          image: D2C_MEDIA.journey[3],
          alt: 'Blanket-wrapped outdoor furniture safely packed for dispatch',
        },
        {
          id: 'installed',
          headline: 'Installed by Our Team',
          body: 'Shipped directly from our Ahmedabad and Pithampur factories and set up on your terrace by trained D\'furn installers.',
          specBadge: 'Pan-India room setup',
          image: D2C_MEDIA.journey[5],
          alt: 'Trained Dfurn team placing and leveling custom sofa pieces inside client home',
        },
      ]
    : [
        {
          id: 'proportions',
          headline: 'Balanced Room Proportions',
          body: `Built around ${product.dimensions} clearances with sturdy steel brackets so modular pieces stay tightly aligned in daily use.`,
          specBadge: '±1.0 mm frame accuracy',
          image: D2C_MEDIA.trust.spaceAhmedabadResidence,
          alt: 'Sunlit Ahmedabad residence featuring Serene Curve modular sofa',
        },
        {
          id: 'endure',
          headline: 'Built to Last for Years',
          body: 'Dried solid Indian hardwood joinery and braced frames complete 14 workshop checks before leaving our Ahmedabad or Pithampur factory.',
          specBadge: '5-Yr Frame Warranty',
          image: D2C_MEDIA.trust.bwTigJoinery,
          alt: 'Artisan fitting solid wood joinery on workshop bench',
        },
        {
          id: 'tailored',
          headline: 'Double-Stitched Seams',
          body: 'Careful machine stitching and hand-tensioned piping keep sofa curves and edges crisp through years of family seating.',
          specBadge: '1-Yr Seam Warranty',
          image: D2C_MEDIA.trust.bwBenchStitching,
          alt: 'Workshop close-up of artisan stitching textured fabric piping',
        },
        {
          id: 'textiles',
          headline: '17 Heavy-Duty Fabric Books',
          body: 'Pick from 17 durable upholstery books tested for daily family wear, or send your own fabric with doorstep pickup in Ahmedabad.',
          specBadge: 'High-wear fabric tested',
          image: D2C_MEDIA.custom.swatchesFlatlay,
          alt: 'Curated boucle, linen, and velvet swatch books arranged flat',
        },
        {
          id: 'choice',
          headline: 'Made to Your Exact Plan',
          body: 'Choose your size, chaise side, wood finish, and seat comfort, all logged directly on your factory job card and GST invoice.',
          specBadge: 'Order-ID tracked build',
          image: D2C_MEDIA.journey[3],
          alt: 'Blanket-wrapped custom furniture packed cleanly for dispatch',
        },
        {
          id: 'installed',
          headline: 'Installed by Our Team',
          body: 'Direct from our workshop to your living room with pan-India delivery, bracket locking, and full packaging removal.',
          specBadge: 'Pan-India room setup',
          image: D2C_MEDIA.journey[5],
          alt: 'Two Dfurn installers positioning and leveling modular sofa',
        },
      ];

  useEffect(() => {
    if (compactStage) return;
    let raf = 0;

    const updateFromScroll = () => {
      raf = 0;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 720;
      const anchorOffset = 104;
      const scrollable = rect.height - vh;
      if (scrollable <= 60) return;

      const passed = Math.max(0, Math.min(scrollable, anchorOffset - rect.top));
      const progress = passed / scrollable;
      const idx = Math.min(
        chapters.length - 1,
        Math.max(0, Math.round(progress * (chapters.length - 1)))
      );
      setActiveIdx(idx);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [chapters.length, compactStage]);

  const selectChapter = (idx: number) => {
    setActiveIdx(idx);
    const el = trackRef.current;
    if (!el) return;
    const vh = window.innerHeight || 720;
    const scrollable = el.offsetHeight - vh;
    if (scrollable > 60) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const frac = idx / Math.max(1, chapters.length - 1);
      window.scrollTo({
        top: Math.round(top - 64 + scrollable * frac),
        behavior: 'smooth',
      });
    }
  };

  const current = chapters[activeIdx] ?? chapters[0];

  const warrantySummary = capabilities.isOutdoor
    ? [
        { years: '5 Years', label: 'Aluminum Frame' },
        { years: '3 Years', label: 'Drainage Core' },
        { years: '1 Year', label: 'Seams & Coating' },
      ]
    : [
        { years: '5 Years', label: 'Hardwood Frame' },
        { years: '3 Years', label: 'HR Comfort Core' },
        { years: '1 Year', label: 'Piping & Seams' },
      ];

  return (
    <section
      ref={trackRef}
      data-testid="d2c-pdp-craft-pillars"
      aria-label="D'furn craft trust pillars and component warranty"
      className={`relative bg-[#FAF8F5] border-y border-[#e6e3dd] ${
        compactStage ? '' : 'lg:min-h-[250vh]'
      }`}
    >
      <div
        className={`${
          compactStage
            ? ''
            : 'lg:sticky lg:top-[calc(var(--d2c-nav-h,64px)+4rem)] lg:h-[calc(100svh-4rem)]'
        } flex items-center px-4 sm:px-8 lg:px-14 py-8 sm:py-10 lg:py-6 transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
      >
        <div className="max-w-[1280px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Properly Scaled Workshop Photo + Adjacent 6-Thumbnail Vertical Rail */}
          <div className="lg:col-span-6 flex items-center gap-2.5 sm:gap-3">
            <div className="relative flex-1 aspect-[4/3.9] max-h-[420px] xl:max-h-[470px] bg-[#e9e5de] overflow-hidden">
              {chapters.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <div
                    key={item.id}
                    aria-hidden={!isActive}
                    className="absolute inset-0 transition-all duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                    style={{
                      opacity: isActive ? 1 : 0,
                      transform: isActive ? 'scale(1)' : 'scale(1.04)',
                      zIndex: isActive ? 2 : 1,
                    }}
                  >
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      loading="lazy"
                      sizes="(min-width: 1024px) 42vw, 82vw"
                      className="object-cover"
                    />
                  </div>
                );
              })}
            </div>

            {/* Adjacent Vertical Thumbnail Strip */}
            <div
              className="w-11 sm:w-12 flex flex-col gap-1.5 shrink-0"
              aria-label="Jump to D'furn trust chapter"
            >
              {chapters.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectChapter(idx)}
                    aria-label={`Inspect ${item.headline}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`relative aspect-square w-full overflow-hidden bg-[#e9e5de] cursor-pointer transition-all duration-300 ${
                      isActive
                        ? 'opacity-100 ring-1 ring-[#141311] scale-[1.04]'
                        : 'opacity-42 hover:opacity-85'
                    }`}
                  >
                    <Image
                      src={item.image}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Balanced D'furn Brand-Trust Typography + Description + Warranty Row */}
          <div className="lg:col-span-6 lg:pl-4 flex flex-col justify-center space-y-5">
            <div className="flex flex-col items-start space-y-1">
              {chapters.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectChapter(idx)}
                    aria-pressed={isActive}
                    className={`group text-left cursor-pointer inline-flex items-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? 'text-[#141311] font-normal'
                        : 'text-[#8c867c] hover:text-[#3d3a34] font-normal'
                    } text-[clamp(1.35rem,2.3vw,2.05rem)] leading-[1.22] tracking-[-0.028em]`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-[2px] bg-[#141311] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive ? 'w-6 mr-2.5 opacity-100' : 'w-0 mr-0 opacity-0'
                      }`}
                    />
                    <span>{item.headline}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3.5 max-w-md pt-1">
              <p
                key={current.id}
                className="text-[14px] sm:text-[15px] leading-relaxed text-[#2b2926] min-h-[4.5rem] transition-opacity duration-300"
              >
                {current.body}
              </p>

              {/* Subtle inline component warranty spec line + About Us link */}
              <div
                data-testid="d2c-warranty-card"
                className="pt-2.5 border-t border-[#e6e3dd] flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[12px] text-[#5c564d]"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {warrantySummary.map((w) => (
                    <span key={w.label} className="inline-flex items-baseline gap-1.5">
                      <strong className="font-semibold text-[#141311]">{w.years}</strong>
                      <span>{w.label}</span>
                    </span>
                  ))}
                </div>
                <Link
                  href="/showcase/about"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    navigateWithOrigin('/showcase/about', e.currentTarget);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-[#141311] border-b border-[#141311]/50 hover:border-[#FF7700] hover:text-[#FF7700] pb-0.5 transition-colors"
                >
                  <span>Explore more about us</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
