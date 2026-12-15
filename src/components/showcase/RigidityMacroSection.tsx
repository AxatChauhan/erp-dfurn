'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import {
  FACTORY_POSTER_SRC,
  FACTORY_VIDEO_SRC,
  FACTORY_VIDEO_WEBM_SRC,
  RIGIDITY_CALLOUTS,
  type RigidityPoint,
} from './showcaseData';
import { StageCraftOverlay } from './StageCraftOverlay';

export interface RigidityMacroSectionProps {
  points: RigidityPoint[];
}

/**
 * Outdoor Furniture Rigidity Macro Section using the unified StageCraftOverlay
 * hairline pinpoint connectors, continuous nearest-part hover tracking, and
 * Apple-style frosted glass Info Pop-Up cards.
 */
export function RigidityMacroSection({ points }: RigidityMacroSectionProps) {
  const callouts =
    points.length === RIGIDITY_CALLOUTS.length
      ? points.map((pt, idx) => ({
          id: ['base', 'arm', 'seat'][idx] ?? `rig-${pt.id}`,
          part: pt.title,
          detail: pt.description,
          x: pt.xPercent / 100,
          y: pt.yPercent / 100,
          ...(idx === 0 ? { dy: 1 as const } : {}),
        }))
      : RIGIDITY_CALLOUTS;

  const [activeId, setActiveId] = useState<string>(callouts[0]?.id ?? 'base');
  const [isPaused, setIsPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      videoRef.current?.pause();
      const rafId = window.requestAnimationFrame(() => setIsPaused(true));
      return () => window.cancelAnimationFrame(rafId);
    }
  }, []);

  const togglePlayback = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {});
      setIsPaused(false);
    } else {
      el.pause();
      setIsPaused(true);
    }
  };

  return (
    <section id="sec-rigidity" className="relative overflow-hidden bg-[#EDEDEB]">
      <div className="relative h-[430px] sm:h-[540px] lg:h-[600px] xl:h-[660px] max-w-[1680px] mx-auto">
        <Image
          src="/showcase/rigidity-macro.jpg"
          alt="D-furn welded aluminum outdoor frame, braided rope tension weave, and weather-resistant cushion macro"
          fill
          quality={80}
          sizes="(max-width: 1680px) 100vw, 1680px"
          className="object-cover object-[68%_center] sm:object-center"
        />

        <div className="hidden 2xl:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#EDEDEB] to-transparent pointer-events-none z-[5]" />
        <div className="hidden 2xl:block absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#EDEDEB] to-transparent pointer-events-none z-[5]" />
        <div className="sm:hidden absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#EDEDEB]/90 via-[#EDEDEB]/55 to-transparent pointer-events-none z-[5]" />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 pt-6 sm:pt-14 pointer-events-none">
          <h2 className="text-3xl sm:text-5xl font-medium tracking-tight leading-[1.06] text-[#1c1b19] max-w-md">
            High-grade
            <br />
            <span className="text-[#B86330] sm:text-[#C27848]">outdoor rigidity.</span>
          </h2>
        </div>

        <StageCraftOverlay
          layout="cover"
          imageAspect={1344 / 756}
          rootClassName="max-sm:[--ox:0.68]"
          defaultInspect={true}
          title="outdoor rigidity"
          callouts={callouts}
          activeCalloutId={activeId}
          onActiveChange={(callout) => setActiveId(callout.id)}
        />
      </div>

      <div className="p-4 lg:p-0 lg:absolute lg:right-8 lg:top-8 z-20 lg:w-64 bg-[#EDEDEB] lg:bg-transparent">
        <div className="max-w-xs lg:max-w-none rounded-xl overflow-hidden bg-[#1D1B18] text-[#FAF8F5] border border-black/15 lg:border-white/20 shadow-xl">
          <div className="relative aspect-video bg-[#12110F]">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              loop
              preload="metadata"
              poster={FACTORY_POSTER_SRC}
              className="w-full h-full object-cover"
            >
              <source src={FACTORY_VIDEO_WEBM_SRC} type="video/webm" />
              <source src={FACTORY_VIDEO_SRC} type="video/mp4" />
            </video>
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={isPaused ? 'Play factory preview' : 'Pause factory preview'}
              className="absolute right-2 bottom-2 w-8 h-8 rounded-full bg-black/75 hover:bg-[#FF7700] text-white border border-white/25 flex items-center justify-center transition cursor-pointer"
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#FAF8F5]/90 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
              <span>Kheda Campus · 350,000 sq. ft.</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
