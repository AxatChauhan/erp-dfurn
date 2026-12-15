'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  FACTORY_POSTER_SRC,
  FACTORY_VIDEO_SRC,
  FACTORY_VIDEO_WEBM_SRC,
} from './showcaseData';
import { useShowcase } from './ShowcaseContext';

const INTRO_DURATION_MS = 2100;
const INTRO_HARD_CEILING_MS = 2800;
const VIDEO_STALL_FALLBACK_MS = 600;
const REVEAL_TRANSITION_MS = 780;

interface FlipDockState {
  transform: string;
  opacity: number;
}

/**
 * Full-screen atmospheric factory preloader with centerpiece d'furn logo reveal,
 * upward clip-path curtain wipe, and FLIP dock transition into ShowcaseNavbar.
 */
export function FactoryApertureLoader() {
  const { introState, startIntroReveal, completeIntro, skipIntro } = useShowcase();
  const [progress, setProgress] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [posterFallback, setPosterFallback] = useState(false);
  const [logoWipedIn, setLogoWipedIn] = useState(false);
  const [flipDock, setFlipDock] = useState<FlipDockState | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);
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
        setFlipDock(null);
        setLogoWipedIn(true);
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

    const logoNode = logoRef.current;
    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      completeIntro();
    };

    const safetyTimer = window.setTimeout(finishOnce, REVEAL_TRANSITION_MS + 140);

    if (!logoNode) {
      finishOnce();
      return () => window.clearTimeout(safetyTimer);
    }

    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.target === logoNode && e.propertyName === 'transform') {
        finishOnce();
      }
    };
    logoNode.addEventListener('transitionend', onTransitionEnd);

    let animCheckRaf = 0;
    const startFlipRaf = window.requestAnimationFrame(() => {
      const startRect = logoNode.getBoundingClientRect();
      const targetEl = document.querySelector<HTMLElement>('[data-testid="showcase-navbar-logo"]');
      const targetRect = targetEl?.getBoundingClientRect();

      if (
        targetRect &&
        targetRect.width > 0 &&
        startRect.width > 0 &&
        targetRect.top >= -10 &&
        targetRect.bottom <= window.innerHeight
      ) {
        const dx = targetRect.left + targetRect.width / 2 - (startRect.left + startRect.width / 2);
        const dy = targetRect.top + targetRect.height / 2 - (startRect.top + startRect.height / 2);
        const scale = targetRect.width / startRect.width;
        setFlipDock({
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
          opacity: 1,
        });
      } else {
        setFlipDock({
          transform: 'translate3d(0px, -28px, 0) scale(0.72)',
          opacity: 0,
        });
      }

      animCheckRaf = window.requestAnimationFrame(() => {
        if (typeof logoNode.getAnimations === 'function' && logoNode.getAnimations().length === 0) {
          finishOnce();
        }
      });
    });

    return () => {
      window.clearTimeout(safetyTimer);
      window.cancelAnimationFrame(startFlipRaf);
      if (animCheckRaf) window.cancelAnimationFrame(animCheckRaf);
      logoNode.removeEventListener('transitionend', onTransitionEnd);
    };
  }, [introState, completeIntro]);

  if (!isVisible) return null;

  const logoTransform = flipDock
    ? flipDock.transform
    : logoWipedIn
      ? 'translate3d(0px, 0px, 0) scale(1)'
      : 'translate3d(0px, 8px, 0) scale(0.95)';

  return (
    <div
      data-factory-loader="true"
      data-testid="factory-aperture-loader"
      role="dialog"
      aria-modal="true"
      aria-label="D'furn factory craft introduction"
      aria-live="polite"
      className={`fixed inset-0 z-50 select-none ${
        isRevealing ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Full-screen edge-to-edge factory curtain */}
      <div
        className="fixed inset-0 bg-[#1D1B18] overflow-hidden"
        style={{
          clipPath: isRevealing ? 'inset(0 0 100% 0)' : 'inset(0 0 0% 0)',
          transition: 'clip-path 780ms cubic-bezier(0.76, 0, 0.24, 1)',
        }}
      >
        <img
          src={FACTORY_POSTER_SRC}
          alt="D'furn Kheda modular furniture factory floor"
          className="absolute inset-0 w-full h-full object-cover brightness-[0.66] contrast-[1.06] saturate-[0.9]"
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
            className={`absolute inset-0 w-full h-full object-cover brightness-[0.66] contrast-[1.06] saturate-[0.9] transition-opacity duration-300 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <source src={FACTORY_VIDEO_WEBM_SRC} type="video/webm" />
            <source src={FACTORY_VIDEO_SRC} type="video/mp4" />
          </video>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B18]/85 via-[#1D1B18]/30 to-[#1D1B18]/55 pointer-events-none" />

        <div
          className={`absolute inset-x-0 bottom-0 px-5 sm:px-10 py-6 sm:py-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-4 text-[#FAF8F5] transition-opacity duration-200 ${
            isRevealing ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#FAF8F5]/75">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] motion-safe:animate-pulse" />
              <span>Kheda Campus · 350,000 sq. ft.</span>
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-[#FAF8F5]">
              {String(progress).padStart(3, '0')}
            </div>
          </div>

          <button
            type="button"
            onClick={skipIntro}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white/10 hover:bg-[#FF7700] text-[#FAF8F5] border border-white/20 text-xs font-medium backdrop-blur-sm transition cursor-pointer flex items-center gap-1.5"
          >
            <span>Skip Intro</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Centerpiece d'furn logo with wipe-in + FLIP glide into ShowcaseNavbar */}
      <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
        <div
          ref={logoRef}
          className="will-change-transform origin-center"
          style={{
            transform: logoTransform,
            opacity: flipDock ? flipDock.opacity : 1,
            transition: flipDock
              ? 'transform 780ms cubic-bezier(0.76, 0, 0.24, 1), opacity 220ms ease'
              : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div
            style={{
              clipPath: logoWipedIn ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
              transition: 'clip-path 620ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <img
              src="/logo.png"
              alt="d'furn"
              width={320}
              height={90}
              className="w-[clamp(180px,28vw,310px)] h-auto object-contain drop-shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
