'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { FACTORY_POSTER_SRC, FACTORY_VIDEO_SRC, FACTORY_VIDEO_WEBM_SRC } from './showcaseData';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { InfiniteLoopShell } from './InfiniteLoopShell';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

const METRICS = [
  { value: 107, suffix: '+', label: 'Catalogue silhouettes' },
  { value: 42, suffix: '+', label: 'Weaves & upholstery shades' },
  { value: 2000, suffix: '+', label: 'UV weather rating hours' },
  { value: 14, suffix: ' days', label: 'Average dispatch lead time' },
];

const PILLARS = [
  {
    index: '01',
    title: 'Single-roof workshop',
    body: 'Welding, rope braiding, timber finishing, and tailoring happen inside one facility so tolerances stay exact.',
  },
  {
    index: '02',
    title: 'Indian climate specs',
    body: 'Marine-grade 6063-T5 aluminum, rapid-drain outdoor foam, and breathable weaves tuned for heat and monsoon.',
  },
  {
    index: '03',
    title: 'Built to your plan',
    body: 'Every piece adapts cleanly across colors, weaves, timber stains, and custom L × B × H mm room dimensions.',
  },
];

export function AboutClient() {
  const { navigateWithOrigin } = useShowcase();
  const [videoPaused, setVideoPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced && videoRef.current) {
      videoRef.current.pause();
      const id = window.requestAnimationFrame(() => setVideoPaused(true));
      return () => window.cancelAnimationFrame(id);
    }
  }, []);

  const toggleVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setVideoPaused(false);
    } else {
      vid.pause();
      setVideoPaused(true);
    }
  };

  const topMirror = (
    <div className="bg-white text-[#141311] pt-28 pb-12 px-5 sm:px-8 lg:px-12">
      <div className="max-w-[1440px] mx-auto space-y-4">
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">About d&apos;furn</p>
        <p className="text-[clamp(2.5rem,5vw,4.5rem)] font-normal tracking-[-0.04em] leading-[1.02] max-w-3xl">
          Furniture engineered for quiet longevity.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <InfiniteLoopShell topBand={topMirror} footer={<D2cFooter />}>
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
                className="text-[clamp(2.5rem,5vw,4.5rem)] font-normal tracking-[-0.04em] leading-[1.02] focus:outline-none"
              >
                <CipherText text="Furniture engineered for quiet longevity." durationMs={360} />
              </h1>
              <p className="text-[16px] sm:text-[18px] leading-relaxed text-[#5a564f] max-w-2xl">
                D&apos;furn designs and manufactures modular living suites, all-weather outdoor seating, bedrooms, home workspaces, and architectural foyer pieces inside our own Indian workshop.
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
            {METRICS.map((m) => (
              <div key={m.label} className="space-y-1.5">
                <p className="text-[clamp(2rem,3.6vw,3.25rem)] font-medium tracking-[-0.04em] leading-none">
                  <CountUpNumber value={m.value} suffix={m.suffix} indianGrouping durationMs={520} />
                </p>
                <p className="text-[13px] text-[#5a564f]">{m.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pillars + film */}
        <section className="px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
          <div className="max-w-[1440px] mx-auto space-y-16">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {PILLARS.map((p) => (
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
              <div className="lg:col-span-7 relative aspect-[16/9] bg-[#141311] overflow-hidden">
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
                <button
                  type="button"
                  onClick={toggleVideo}
                  aria-label={videoPaused ? 'Play workshop film' : 'Pause workshop film'}
                  className="absolute bottom-4 right-4 h-10 w-10 rounded-full bg-[#ffffff]/92 text-[#141311] flex items-center justify-center cursor-pointer"
                >
                  {videoPaused ? (
                    <Play className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Pause className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-medium tracking-[-0.03em] leading-tight">
                  From raw aluminum &amp; timber to the room you live in.
                </h2>
                <p className="text-[15px] leading-relaxed text-[#5a564f]">
                  Visit the catalogue to inspect weaves, dimensions, and room finishes across all five spaces, or sign in to collect sample requests for your next project.
                </p>
                <div className="pt-2">
                  <Link
                    href="/showcase/products"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateWithOrigin('/showcase/products', e.currentTarget);
                    }}
                    className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-medium uppercase tracking-[0.08em] transition-colors"
                  >
                    <span>Explore catalogue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </InfiniteLoopShell>
    </div>
  );
}
