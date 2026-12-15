'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  FACTORY_POSTER_SRC,
  FACTORY_VIDEO_BEATS,
  FACTORY_VIDEO_SRC,
  FACTORY_VIDEO_WEBM_SRC,
} from './showcaseData';
import { useShowcase } from './ShowcaseContext';

const INTRO_DURATION_MS = 2300;
const INTRO_HARD_CEILING_MS = 2800;
const VIDEO_STALL_FALLBACK_MS = 600;
const REVEAL_TRANSITION_MS = 650;

/**
 * First-visit "Raw Material -> Living Space" aperture preloader.
 * Plays the 3-beat Kheda factory montage inside a centered 16:9 frame,
 * then expands on the compositor to unveil HeroSection.
 */
export function FactoryApertureLoader() {
  const { introState, startIntroReveal, completeIntro, skipIntro } = useShowcase();
  const [progress, setProgress] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [posterFallback, setPosterFallback] = useState(false);
  const apertureRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isVisible = introState !== 'done';
  const isRevealing = introState === 'revealing';

  useEffect(() => {
    if (!isVisible) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      skipIntro();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVisible, skipIntro]);

  useEffect(() => {
    if (introState !== 'active') return;

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.currentTime = 0;
      void videoEl.play().catch(() => {
        setPosterFallback(true);
      });
    }

    const startTime = performance.now();
    let rafId = 0;
    let triggered = false;
    let initialized = false;

    const triggerReveal = () => {
      if (triggered) return;
      triggered = true;
      setProgress(100);
      startIntroReveal();
    };

    const tick = (now: number) => {
      if (!initialized) {
        initialized = true;
        setPosterFallback(false);
      }
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round((elapsed / INTRO_DURATION_MS) * 100));
      setProgress(pct);
      if (elapsed >= INTRO_DURATION_MS) {
        triggerReveal();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    const ceilingTimer = window.setTimeout(triggerReveal, INTRO_HARD_CEILING_MS);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(ceilingTimer);
    };
  }, [introState, startIntroReveal]);

  useEffect(() => {
    if (introState !== 'active' || videoReady || posterFallback) return;
    const stallTimer = window.setTimeout(() => {
      setPosterFallback(true);
    }, VIDEO_STALL_FALLBACK_MS);
    return () => window.clearTimeout(stallTimer);
  }, [introState, videoReady, posterFallback]);

  useEffect(() => {
    if (introState !== 'revealing') return;

    const node = apertureRef.current;
    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      completeIntro();
    };

    const safetyTimer = window.setTimeout(finishOnce, REVEAL_TRANSITION_MS + 100);

    if (!node) {
      finishOnce();
      return () => window.clearTimeout(safetyTimer);
    }

    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.target === node && e.propertyName === 'transform') {
        finishOnce();
      }
    };
    node.addEventListener('transitionend', onTransitionEnd);

    const checkRaf = window.requestAnimationFrame(() => {
      if (typeof node.getAnimations === 'function' && node.getAnimations().length === 0) {
        finishOnce();
      }
    });

    return () => {
      window.clearTimeout(safetyTimer);
      window.cancelAnimationFrame(checkRaf);
      node.removeEventListener('transitionend', onTransitionEnd);
    };
  }, [introState, completeIntro]);

  const activeBeat = useMemo(() => {
    const elapsedSec = (progress / 100) * 2.8;
    return (
      FACTORY_VIDEO_BEATS.find((b) => elapsedSec >= b.startSec && elapsedSec < b.endSec) ??
      FACTORY_VIDEO_BEATS[FACTORY_VIDEO_BEATS.length - 1]
    );
  }, [progress]);

  if (!isVisible) return null;

  return (
    <div
      data-factory-loader="true"
      data-testid="factory-aperture-loader"
      role="dialog"
      aria-modal="true"
      aria-label="D'furn factory craft introduction"
      aria-live="polite"
      className={`fixed inset-0 z-50 bg-[#1D1B18] text-[#FAF8F5] flex flex-col items-center justify-between px-5 py-6 sm:py-10 pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none transition-opacity duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isRevealing ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
    >
      <div className="w-full max-w-4xl flex items-center justify-between gap-3">
        <div className="bg-white/95 px-3 py-1.5 rounded-full shadow-sm flex items-center">
          <img
            src="/logo.png"
            alt="d'furn"
            width={84}
            height={24}
            className="h-5 w-auto object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#FAF8F5]/80">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] motion-safe:animate-pulse" />
          <span>Kheda Campus · 350,000 sq. ft.</span>
        </div>
      </div>

      <div className="w-[min(86vw,520px)] flex flex-col items-stretch">
        <div
          ref={apertureRef}
          className={`relative w-full aspect-video rounded-2xl overflow-hidden border border-white/15 bg-[#12110F] shadow-2xl will-change-transform origin-center transition-[transform,opacity] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isRevealing ? 'scale-[2.35] opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          <img
            src={FACTORY_POSTER_SRC}
            alt="D'furn Kheda modular furniture factory floor"
            className="absolute inset-0 w-full h-full object-cover"
          />

          {!posterFallback && (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              loop
              preload="auto"
              poster={FACTORY_POSTER_SRC}
              onCanPlay={() => setVideoReady(true)}
              onError={() => setPosterFallback(true)}
              className={`relative w-full h-full object-cover transition-opacity duration-300 ${
                videoReady ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <source src={FACTORY_VIDEO_WEBM_SRC} type="video/webm" />
              <source src={FACTORY_VIDEO_SRC} type="video/mp4" />
            </video>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20 pointer-events-none" />
          <div className="absolute left-3.5 bottom-3 flex items-center gap-2 text-[11px] font-medium tracking-wider uppercase text-white/90 pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700]" />
            <span>Raw Material to Living Space</span>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs tracking-wider uppercase text-[#FAF8F5]/85">
            <span>{activeBeat.label}</span>
            <span className="tabular-nums font-semibold">
              {String(progress).padStart(2, '0')}%
            </span>
          </div>
          <div className="h-[2px] w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full w-full bg-[#FF7700] origin-left will-change-transform transition-transform duration-100 ease-linear"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
        </div>
      </div>

      <div className="w-full max-w-4xl flex items-center justify-between gap-4">
        <span className="text-[11px] text-[#FAF8F5]/60 hidden sm:inline">
          Crafted in Gujarat · 30 Years of Modular Precision
        </span>
        <button
          type="button"
          onClick={skipIntro}
          className="min-h-[44px] px-4 py-2 rounded-full bg-white/10 hover:bg-[#FF7700] text-[#FAF8F5] border border-white/20 text-xs font-medium transition cursor-pointer ml-auto flex items-center gap-1.5"
        >
          <span>Skip Intro</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
