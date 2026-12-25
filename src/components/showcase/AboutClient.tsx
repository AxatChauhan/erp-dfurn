'use client';

import React, { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { FACTORY_POSTER_SRC, FACTORY_VIDEO_SRC, FACTORY_VIDEO_WEBM_SRC } from './showcaseData';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { ComponentWarrantyCard } from './ComponentWarrantyCard';
import { useShowcase } from './ShowcaseContext';

const DEFAULT_PILLARS = [
  {
    index: '01',
    title: 'One-roof workshop',
    body: 'Welding, outdoor weaving, woodwork, and fabric stitching all happen inside our own factory so every piece fits accurately.',
  },
  {
    index: '02',
    title: 'Made for Indian weather',
    body: 'Rust-proof outdoor aluminum, quick-dry seat foam, and breathable fabrics tested for Indian heat and monsoons.',
  },
  {
    index: '03',
    title: 'Custom fit to your room',
    body: 'Pick your size in L × B × H mm, choose your color and weave, or send your own fabric for tailoring.',
  },
];

const COMMISSIONED_SPACES = [
  {
    title: 'Coastal Villa Verandah, Alibaug',
    scope: 'Terracotta Daybeds & Woven Lounge Chairs · Sun-safe outdoor fabric',
    image: D2C_MEDIA.trust.spaceVillaTerrace,
    alt: 'Outdoor terrace furnished with daybed and woven chairs',
  },
  {
    title: 'Private Home, Ahmedabad',
    scope: 'Curved Modular Sofa · Olive textured fabric & solid teak base',
    image: D2C_MEDIA.trust.spaceAhmedabadResidence,
    alt: 'Living room fitted with curved olive sofa',
  },
  {
    title: 'Design Studio Lounge, Mumbai',
    scope: 'Walnut Work Desks & Lounge Chairs · Smooth leatherette',
    image: D2C_MEDIA.trust.spaceWorkplaceStudy,
    alt: 'Work studio fitted with solid walnut desk and lounge chair',
  },
];

export function AboutClient() {
  const { navigateWithOrigin, cmsSections, siteConfig, catalogProducts, fabricBooks } = useShowcase();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const aboutHero = cmsSections.find((s) => s.pageKey === 'about' && s.sectionKey === 'hero');
  const aboutWorkshop = cmsSections.find((s) => s.pageKey === 'about' && s.sectionKey === 'workshop');

  const productCount = catalogProducts.length > 0 ? catalogProducts.length : 107;
  const shadeCount = fabricBooks.reduce((sum, b) => sum + (b.shades?.length || 0), 0) || 42;
  const leadDays = siteConfig?.installLeadDays ?? 14;

  const metrics = [
    { value: productCount, suffix: '+', label: 'Furniture designs' },
    { value: shadeCount, suffix: '+', label: 'Fabric & rope shades' },
    { value: 2000, suffix: '+', label: 'Sun-safe test hours' },
    { value: leadDays, suffix: ' days', label: 'Average build & dispatch time' },
  ];

  const heroHeadline = aboutHero?.title?.trim() || 'Furniture built carefully for everyday living.';
  const heroSubtitle =
    aboutHero?.subtitle?.trim() ||
    "D'furn designs and builds living room sofas, beds, all-weather outdoor seating, home office desks, and entryway furniture inside our own Indian workshops.";
  const workshopHeadline =
    aboutWorkshop?.title?.trim() || 'From raw wood and aluminum to the room you live in.';
  const workshopSubtitle =
    aboutWorkshop?.subtitle?.trim() ||
    'Browse our catalogue to check dimensions, fabrics, and delivery slots online, or reach out for custom room sizes for homes and commercial spaces.';

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced && videoRef.current) {
      videoRef.current.pause();
    }
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <main id="d2c-main-content">
        {/* Hero */}
        <section className="pt-28 sm:pt-36 pb-16 px-5 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto space-y-12">
            <div className="max-w-3xl space-y-5">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                About d&apos;furn
              </p>
              <h1
                tabIndex={-1}
                data-d2c-page-heading="true"
                className="text-[clamp(2rem,4.5vw,4.25rem)] font-normal tracking-[-0.04em] leading-[1.05] focus:outline-none"
              >
                <CipherText text={heroHeadline} durationMs={360} />
              </h1>
              <p className="text-[16px] sm:text-[18px] leading-relaxed text-[#5a564f] max-w-2xl">
                {heroSubtitle}
              </p>
            </div>

            <div className="relative aspect-[16/9] w-full bg-[#141311] overflow-hidden">
              <Image
                src={D2C_MEDIA.pages.aboutWorkshop}
                alt="Inside the D'furn workshop"
                fill
                priority
                sizes="100vw"
                className="object-cover grayscale contrast-[1.04]"
              />
            </div>
          </div>
        </section>

        {/* Metrics */}
        <section className="px-5 sm:px-8 lg:px-12 py-14 border-y border-[#e6e3dd] bg-[#f7f6f4]">
          <div className="max-w-[1440px] mx-auto grid grid-cols-2 lg:grid-cols-4 gap-8">
            {metrics.map((m) => (
              <div key={m.label} className="space-y-1.5">
                <p className="text-[clamp(1.75rem,3.4vw,3.1rem)] font-medium tracking-[-0.04em] leading-none">
                  <CountUpNumber value={m.value} suffix={m.suffix} indianGrouping durationMs={520} />
                </p>
                <p className="text-[13px] text-[#5a564f]">{m.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pillars + film */}
        <section className="px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
          <div className="max-w-[1440px] mx-auto space-y-16">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {DEFAULT_PILLARS.map((p) => (
                <div key={p.index} className="space-y-3 border-t border-[#e6e3dd] pt-5">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#7c766d] tabular-nums">
                    {p.index}
                  </span>
                  <h2 className="text-[20px] font-medium tracking-[-0.025em]">{p.title}</h2>
                  <p className="text-[15px] leading-relaxed text-[#5a564f]">{p.body}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 relative aspect-[16/9] bg-[#141311] overflow-hidden rounded-xl">
                <video
                  ref={videoRef}
                  autoPlay
                  loop
                  muted
                  playsInline
                  poster={FACTORY_POSTER_SRC}
                  className="w-full h-full object-cover"
                >
                  <source src={FACTORY_VIDEO_WEBM_SRC} type="video/webm" />
                  <source src={FACTORY_VIDEO_SRC} type="video/mp4" />
                </video>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <h2 className="text-[clamp(1.65rem,3vw,2.4rem)] font-medium tracking-[-0.03em] leading-tight">
                  {workshopHeadline}
                </h2>
                <p className="text-[15px] leading-relaxed text-[#5a564f]">
                  {workshopSubtitle}
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <Link
                    href="/showcase/products"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateWithOrigin('/showcase/products', e.currentTarget);
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-medium uppercase tracking-[0.08em] transition-colors"
                  >
                    <span>Browse furniture</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/showcase/policies"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateWithOrigin('/showcase/policies', e.currentTarget);
                    }}
                    className="inline-flex items-center min-h-[44px] px-6 rounded-full border border-[#141311] hover:bg-black/5 text-[#141311] text-[13px] font-medium uppercase tracking-[0.08em] transition-colors"
                  >
                    <span>Policies &amp; care</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workshop Craft Details + Customer Spaces + Clear Warranty */}
        <section
          aria-label="Workshop details and customer spaces"
          className="px-5 sm:px-8 lg:px-12 py-16 sm:py-24 bg-[#FAF8F5] border-t border-[#e6e3dd]"
        >
          <div className="max-w-[1440px] mx-auto space-y-16">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white border border-[#e6e3dd] overflow-hidden">
                <div className="relative aspect-[4/3]">
                  <Image
                    src={D2C_MEDIA.trust.bwBenchStitching}
                    alt="Tailor stitching fabric piping on a sewing machine"
                    fill
                    sizes="(min-width: 768px) 46vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-5 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-[#FF7700] font-semibold">
                    Stitching floor
                  </p>
                  <p className="text-[17px] font-medium">Double-stitched seams &amp; piping</p>
                  <p className="text-[13.5px] text-[#5a564f]">
                    Strong upholstery threads and concealed outdoor zippers stitched in-house.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#e6e3dd] overflow-hidden">
                <div className="relative aspect-[4/3]">
                  <Image
                    src={D2C_MEDIA.trust.bwTigJoinery}
                    alt="Solid wood joint fitted next to welded aluminum frame"
                    fill
                    sizes="(min-width: 768px) 46vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-5 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-[#FF7700] font-semibold">
                    Wood &amp; metal frames
                  </p>
                  <p className="text-[17px] font-medium">Dried solid wood &amp; welded aluminum</p>
                  <p className="text-[13.5px] text-[#5a564f]">
                    Every outdoor aluminum and indoor wood frame is checked within ±1 mm before finishing.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                  Customer spaces
                </p>
                <h2 className="text-[24px] sm:text-[32px] font-medium tracking-[-0.025em]">
                  In Indian homes, villas &amp; workspaces.
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {COMMISSIONED_SPACES.map((sp) => (
                  <article key={sp.title} className="space-y-2.5">
                    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#eeece8] border border-[#e6e3dd]">
                      <Image
                        src={sp.image}
                        alt={sp.alt}
                        fill
                        sizes="(min-width: 768px) 30vw, 100vw"
                        className="object-cover"
                      />
                    </div>
                    <h3 className="text-[16px] font-medium text-[#141311]">{sp.title}</h3>
                    <p className="text-[13px] text-[#5a564f]">{sp.scope}</p>
                  </article>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                  Warranty coverage
                </p>
                <h2 className="text-[24px] sm:text-[32px] font-medium tracking-[-0.025em]">
                  Clear cover for every part.
                </h2>
              </div>
              <div className="space-y-4">
                <ComponentWarrantyCard isOutdoor={false} />
                <ComponentWarrantyCard isOutdoor />
              </div>
            </div>

            {siteConfig?.sellerAddress || siteConfig?.supportEmail || siteConfig?.supportPhone ? (
              <div className="rounded-2xl bg-white border border-[#e6e3dd] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                    Factory &amp; Support Desk
                  </p>
                  <p className="text-[15px] font-medium text-[#141311]">
                    {siteConfig.sellerLegalName || "D'furn Modular Systems"}
                  </p>
                  {siteConfig.sellerAddress ? (
                    <p className="text-[13px] text-[#5a564f]">{siteConfig.sellerAddress}</p>
                  ) : null}
                </div>
                <div className="text-[13px] text-[#4b4842] space-y-1 sm:text-right">
                  {siteConfig.supportPhone ? <p>Phone: {siteConfig.supportPhone}</p> : null}
                  {siteConfig.supportEmail ? <p>Email: {siteConfig.supportEmail}</p> : null}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <D2cFooter />
    </div>
  );
}
