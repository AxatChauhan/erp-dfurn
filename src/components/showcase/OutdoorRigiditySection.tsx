'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { FACTORY_POSTER_SRC, FACTORY_VIDEO_SRC, FACTORY_VIDEO_WEBM_SRC } from './showcaseData';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';

interface ProofTab {
  id: string;
  label: string;
  title: string;
  detail: string;
  metric: number;
  suffix: string;
  metricLabel: string;
  decimals?: number;
  image: string;
}

const PROOF_TABS: ProofTab[] = [
  {
    id: 'monsoon',
    label: 'Monsoon Ready',
    title: 'Quick-dry core drains in minutes.',
    detail:
      'Open-cell reticulated cushions shed heavy monsoon rain and return to crisp lounge comfort far faster than conventional indoor foam.',
    metric: 45,
    suffix: ' min',
    metricLabel: 'Average drain & dry time',
    image: D2C_MEDIA.rigidity.waterBeading,
  },
  {
    id: 'frame',
    label: 'TIG Aluminum',
    title: 'Marine-grade frames built for salt air.',
    detail:
      'Every outdoor chassis uses 2.0 mm 6063-T5 aluminum with 360-degree TIG welds and matte powder coating built to resist coastal humidity.',
    metric: 2.0,
    decimals: 1,
    suffix: ' mm',
    metricLabel: 'Structural wall thickness',
    image: D2C_MEDIA.rigidity.aluminumWeld,
  },
  {
    id: 'liveliness',
    label: 'UV & Liveliness',
    title: 'Color-fast rope that stays taut outdoors.',
    detail:
      'Solution-dyed acrylic cords resist fading under harsh Indian summers while keeping relaxed bounce and crisp architectural lines.',
    metric: 2000,
    suffix: '+',
    metricLabel: 'UV resistance hours',
    image: D2C_MEDIA.rigidity.livelinessSun,
  },
];

export function OutdoorRigiditySection() {
  const [activeId, setActiveId] = useState(PROOF_TABS[0].id);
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

  const active = PROOF_TABS.find((t) => t.id === activeId) ?? PROOF_TABS[0];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveId(PROOF_TABS[(idx + 1) % PROOF_TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveId(PROOF_TABS[(idx - 1 + PROOF_TABS.length) % PROOF_TABS.length].id);
    }
  };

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

  return (
    <section
      id="sec-rigidity"
      data-testid="d2c-rigidity-section"
      data-d2c-snap-section="true"
      aria-label="Outdoor rigidity and liveliness proof"
      className="bg-[#f7f6f4] text-[#141311] px-5 sm:px-8 lg:px-12 py-12 lg:py-0 lg:h-[100svh] lg:min-h-[640px] lg:max-h-[920px] flex flex-col justify-center border-y border-[#e6e3dd] overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto space-y-6 lg:space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Built for rain, sun &amp; everyday life
            </p>
            <CipherText
              text="Engineered rigidity. Effortless liveliness."
              as="h2"
              inView
              className="text-[clamp(1.65rem,2.9vw,2.65rem)] font-medium tracking-[-0.035em] leading-[1.06]"
            />
          </div>

          <div className="flex flex-wrap gap-2 shrink-0" role="tablist" aria-label="Durability proofs">
            {PROOF_TABS.map((tab, idx) => {
              const selected = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  id={`rigidity-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`rigidity-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => setActiveId(tab.id)}
                  className={`h-9 px-4 rounded-full text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#FF7700] text-white'
                      : 'border border-[#cfcac0] bg-white text-[#141311] hover:border-[#FF7700]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id={`rigidity-panel-${active.id}`}
          role="tabpanel"
          aria-labelledby={`rigidity-tab-${active.id}`}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
        >
          {/* Active proof visual: w-full min-w-0 prevents aspect/stretch grid overflow */}
          <div className="lg:col-span-7 w-full min-w-0 relative h-[280px] sm:h-[360px] lg:h-[clamp(340px,54vh,500px)] bg-[#141311] overflow-hidden">
            {PROOF_TABS.map((tab) => (
              <Image
                key={tab.id}
                src={tab.image}
                alt={tab.title}
                fill
                sizes="(min-width: 1024px) 58vw, 100vw"
                className={`object-cover transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  tab.id === activeId ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
                }`}
              />
            ))}
          </div>

          {/* Metrics + factory loop */}
          <div className="lg:col-span-5 w-full min-w-0 flex flex-col justify-between gap-5 lg:h-[clamp(340px,54vh,500px)]">
            <div className="space-y-3">
              <div className="text-[clamp(2.5rem,4.4vw,4rem)] font-medium tracking-[-0.04em] leading-none">
                <CountUpNumber
                  value={active.metric}
                  decimals={active.decimals ?? 0}
                  suffix={active.suffix}
                  indianGrouping={!active.decimals}
                  durationMs={520}
                />
              </div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64]">
                {active.metricLabel}
              </p>
              <CipherText
                text={active.title}
                triggerKey={active.id}
                as="h3"
                className="text-[20px] font-medium tracking-[-0.025em]"
              />
              <p className="text-[14px] leading-relaxed text-[#4b4842]">
                {active.detail}
              </p>
            </div>

            {/* Subtle workshop loop */}
            <div className="relative w-full h-[180px] sm:h-[200px] lg:h-[clamp(150px,24vh,225px)] bg-[#141311] overflow-hidden shrink-0">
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
                className="absolute bottom-3 right-3 h-9 w-9 rounded-full bg-[#ffffff]/90 text-[#141311] flex items-center justify-center cursor-pointer"
              >
                {videoPaused ? (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              <span className="absolute left-3 bottom-3 px-2.5 py-1 rounded-full bg-[#141311]/75 text-[#ffffff] text-[10px] uppercase tracking-[0.1em]">
                Inside the workshop
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
