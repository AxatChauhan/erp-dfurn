'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { Pause, Play, ArrowRight } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { useShowcase } from './ShowcaseContext';
import { CipherText } from './CipherText';

const BEAT_CAPTIONS = [
  'Enter quietly.',
  'Every room begins empty.',
  'Then comes craft and gathering.',
  'Stepping toward the light.',
  'Open skies await.',
  'Built to stay outdoors.',
  "d'furn",
];

/**
 * 7-beat cinematic intro orchestrated via GSAP:
 * 1. Exterior door splits open & camera pushes through
 * 2. Empty warm living room
 * 3. Horizontal wipe/morph into furnished living room
 * 4. Sliding glass doors part horizontally
 * 5. Empty outdoor terrace pan & zoom
 * 6. Horizontal wipe/morph into furnished outdoor space
 * 7. Zoom onto armrest macro with subtle d'furn wordmark match-cutting into navbar
 */
export function RoomWalkIntro() {
  const { introState, completeIntro, skipIntro } = useShowcase();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [beat, setBeat] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (introState !== 'active') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skipIntro();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introState, skipIntro]);

  useEffect(() => {
    if (introState !== 'active') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const id = window.requestAnimationFrame(() => completeIntro());
      return () => window.cancelAnimationFrame(id);
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.inOut' },
        onComplete: () => {
          document.body.style.overflow = prevOverflow;
          completeIntro();
        },
      });
      tlRef.current = tl;

      // Initial reset
      gsap.set(['.ri-door-left', '.ri-door-right'], { xPercent: 0 });
      gsap.set('.ri-layer-empty', { opacity: 1, scale: 1 });
      gsap.set('.ri-layer-festive', { clipPath: 'inset(0 100% 0 0)', opacity: 1, scale: 1.04 });
      gsap.set('.ri-layer-glass', { opacity: 0, scale: 1.02 });
      gsap.set(['.ri-glass-left', '.ri-glass-right'], { xPercent: 0 });
      gsap.set('.ri-layer-out-empty', { opacity: 0, scale: 1.08 });
      gsap.set('.ri-layer-out-furn', { clipPath: 'inset(0 100% 0 0)', opacity: 1, scale: 1.04 });
      gsap.set('.ri-layer-logo', { opacity: 0, scale: 1.08 });
      gsap.set('.ri-badge-mark', { opacity: 0, scale: 0.92 });
      gsap.set('.ri-door-wrap', { opacity: 1, scale: 1 });

      // Beat 1: Door opens + push through into empty room
      tl.call(() => setBeat(0))
        .to('.ri-door-left', { xPercent: -98, duration: 1.15, ease: 'power3.inOut' }, 0.3)
        .to('.ri-door-right', { xPercent: 98, duration: 1.15, ease: 'power3.inOut' }, 0.3)
        .to('.ri-door-wrap', { scale: 1.16, duration: 1.25, ease: 'power2.in' }, 0.35)
        .to('.ri-door-wrap', { opacity: 0, duration: 0.35 }, 1.25)

        // Beat 2: Empty living room hold & gentle drift
        .call(() => setBeat(1), undefined, 1.25)
        .to('.ri-layer-empty', { scale: 1.05, duration: 1.05, ease: 'sine.inOut' }, 1.25)

        // Beat 3: Horizontal wipe / morph to furnished living room
        .call(() => setBeat(2), undefined, 2.2)
        .to(
          '.ri-layer-festive',
          { clipPath: 'inset(0 0% 0 0)', scale: 1, duration: 1.25, ease: 'power3.inOut' },
          2.2
        )

        // Beat 4: Pan to sliding glass doors & part horizontally
        .call(() => setBeat(3), undefined, 3.85)
        .to('.ri-layer-glass', { opacity: 1, scale: 1, duration: 0.55 }, 3.85)
        .to('.ri-glass-left', { xPercent: -96, duration: 1.05, ease: 'power3.inOut' }, 4.25)
        .to('.ri-glass-right', { xPercent: 96, duration: 1.05, ease: 'power3.inOut' }, 4.25)

        // Beat 5: Empty outdoor space
        .call(() => setBeat(4), undefined, 4.45)
        .to('.ri-layer-out-empty', { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, 4.45)
        .to('.ri-layer-glass', { opacity: 0, duration: 0.4 }, 4.95)

        // Beat 6: Horizontal wipe/morph to furnished outdoor terrace
        .call(() => setBeat(5), undefined, 5.55)
        .to(
          '.ri-layer-out-furn',
          { clipPath: 'inset(0 0% 0 0)', scale: 1, duration: 1.15, ease: 'power3.inOut' },
          5.55
        )

        // Beat 7: Subtle armrest logo macro + fade out to live hero
        .call(() => setBeat(6), undefined, 6.95)
        .to('.ri-layer-logo', { opacity: 1, scale: 1, duration: 0.75, ease: 'power2.out' }, 6.95)
        .to('.ri-badge-mark', { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out' }, 7.2)
        .to(rootRef.current, { opacity: 0, duration: 0.65, ease: 'power2.inOut' }, 8.0);
    }, rootRef);

    return () => {
      document.body.style.overflow = prevOverflow;
      tlRef.current = null;
      ctx.revert();
    };
  }, [introState, completeIntro]);

  const togglePause = () => {
    const tl = tlRef.current;
    if (!tl) return;
    if (paused) {
      tl.play();
      setPaused(false);
    } else {
      tl.pause();
      setPaused(true);
    }
  };

  if (introState !== 'active') return null;

  return (
    <div
      ref={rootRef}
      data-d2c-intro-overlay="true"
      data-testid="d2c-intro-overlay"
      role="region"
      aria-label="D'furn architectural welcome sequence"
      className="fixed inset-0 z-[80] bg-[#141311] text-[#ffffff] overflow-hidden"
    >
      {/* Beat 2: Empty Living Room */}
      <div className="ri-layer-empty absolute inset-0">
        <Image
          src={D2C_MEDIA.intro.roomEmpty}
          alt="Empty warm sunlit living room"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>

      {/* Beat 3: Furnished Living Room (horizontal wipe) */}
      <div className="ri-layer-festive absolute inset-0">
        <Image
          src={D2C_MEDIA.intro.roomFestive}
          alt="Furnished living room"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>

      {/* Beat 5: Empty Outdoor Terrace */}
      <div className="ri-layer-out-empty absolute inset-0">
        <Image
          src={D2C_MEDIA.intro.outdoorEmpty}
          alt="Empty sun-drenched outdoor terrace"
          fill
          sizes="100vw"
          className="object-cover"
        />
      </div>

      {/* Beat 6: Furnished Outdoor Terrace (horizontal wipe) */}
      <div className="ri-layer-out-furn absolute inset-0">
        <Image
          src={D2C_MEDIA.intro.outdoorFurnished}
          alt="Furnished outdoor terrace with D'furn range"
          fill
          sizes="100vw"
          className="object-cover"
        />
      </div>

      {/* Beat 4: Sliding Glass Door Panels */}
      <div className="ri-layer-glass absolute inset-0 pointer-events-none">
        <div
          className="ri-glass-left absolute inset-0 overflow-hidden"
          style={{ clipPath: 'inset(0 50% 0 0)' }}
        >
          <Image
            src={D2C_MEDIA.intro.slidingDoorGlass}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-y-0 right-[50%] w-px bg-white/40" />
        </div>
        <div
          className="ri-glass-right absolute inset-0 overflow-hidden"
          style={{ clipPath: 'inset(0 0 0 50%)' }}
        >
          <Image
            src={D2C_MEDIA.intro.slidingDoorGlass}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>
      </div>

      {/* Beat 1: Exterior Double Door Split */}
      <div className="ri-door-wrap absolute inset-0 pointer-events-none">
        <div
          className="ri-door-left absolute inset-0 overflow-hidden"
          style={{ clipPath: 'inset(0 50% 0 0)' }}
        >
          <Image
            src={D2C_MEDIA.intro.doorExterior}
            alt="Architectural teak entrance door"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <div
          className="ri-door-right absolute inset-0 overflow-hidden"
          style={{ clipPath: 'inset(0 0 0 50%)' }}
        >
          <Image
            src={D2C_MEDIA.intro.doorExterior}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>
      </div>

      {/* Beat 7: Subtle Armrest Logo Macro */}
      <div className="ri-layer-logo absolute inset-0">
        <Image
          src={D2C_MEDIA.intro.logoCloseup}
          alt="D'furn brushed aluminum lounge armrest detail"
          fill
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-black/18" />
        <div className="ri-badge-mark absolute inset-0 flex items-center justify-center">
          <div className="px-6 py-3 rounded-full bg-white/95 backdrop-blur-md border border-[#e6e3dd] shadow-md">
            <Image
              src="/logo.png"
              alt="d'furn"
              width={92}
              height={26}
              className="h-6 w-auto object-contain"
            />
          </div>
        </div>
      </div>

      {/* Subtle legibility scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none"
      />

      {/* Bottom caption + controls */}
      <div className="absolute inset-x-0 bottom-0 z-20 px-6 sm:px-10 pb-8 flex items-end justify-between gap-6">
        <div className="max-w-md space-y-1">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#ffffff]/70 tabular-nums">
            0{Math.min(7, beat + 1)} / 07
          </p>
          <CipherText
            text={BEAT_CAPTIONS[beat] ?? ''}
            triggerKey={beat}
            as="p"
            durationMs={340}
            className="text-[20px] sm:text-[26px] font-normal tracking-[-0.025em] leading-tight text-[#ffffff]"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={togglePause}
            aria-label={paused ? 'Play intro' : 'Pause intro'}
            className="h-10 w-10 rounded-full bg-[#ffffff]/16 hover:bg-[#ffffff]/28 border border-[#ffffff]/35 text-[#ffffff] backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
          >
            {paused ? (
              <Play className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Pause className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            data-testid="d2c-skip-intro"
            onClick={skipIntro}
            className="h-10 px-4 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-medium uppercase tracking-[0.08em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>Skip intro</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
