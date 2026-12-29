'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { shouldTriggerLoopWrap } from './d2cMotionUtils';
import { useShowcase } from './ShowcaseContext';
import { useCompactStageLayout } from './usePhoneLayout';

export interface InfiniteLoopShellProps {
  topBand: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Seamless endless-loop page shell: appends an inert, aria-hidden mirror of
 * the page's top band below the footer and silently wraps back to scrollY = 0
 * once the user scrolls past the footer into the mirrored band.
 */
export function InfiniteLoopShell({
  topBand,
  footer,
  children,
}: InfiniteLoopShellProps) {
  const { isOverlayOpen } = useShowcase();
  const compactLayout = useCompactStageLayout();
  const cloneRef = useRef<HTMLDivElement | null>(null);
  const lastWrapAtRef = useRef<number>(0);
  const prevScrollYRef = useRef<number>(0);
  const hashActiveRef = useRef<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(Boolean(mq?.matches));
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const onHash = () => {
      hashActiveRef.current = Boolean(window.location.hash);
      if (hashActiveRef.current) {
        window.setTimeout(() => {
          hashActiveRef.current = false;
        }, 900);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    prevScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const cloneEl = cloneRef.current;
      if (!cloneEl) return;

      const y = window.scrollY;
      const scrollingDown = y > prevScrollYRef.current;
      prevScrollYRef.current = y;

      const cloneTop = cloneEl.getBoundingClientRect().top + y;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const wrapLineY = Math.min(Math.max(120, cloneTop + 8), Math.max(120, maxScroll - 8));

      if (
        shouldTriggerLoopWrap({
          scrollY: y,
          wrapLineY,
          lastWrapAt: lastWrapAtRef.current,
          now: performance.now(),
          locked: isOverlayOpen || compactLayout,
          hashActive: hashActiveRef.current,
          reducedMotion,
          scrollingDown,
        })
      ) {
        const overshoot = Math.max(0, Math.min(24, y - cloneTop));
        lastWrapAtRef.current = performance.now();
        prevScrollYRef.current = overshoot;
        window.scrollTo({ top: overshoot, behavior: 'instant' });
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isOverlayOpen, compactLayout, reducedMotion]);

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const showBackToTop = reducedMotion || compactLayout;

  return (
    <div className="relative min-h-screen bg-white text-[#141311]">
      <main id="d2c-main-content">{children}</main>

      {footer}

      {showBackToTop ? (
        <div className="py-10 df-safe-bottom flex items-center justify-center bg-white border-t border-[#e6e3dd]">
          <button
            type="button"
            onClick={handleBackToTop}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-xs font-medium tracking-[0.08em] uppercase cursor-pointer transition-colors df-squash-press"
          >
            <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Back to top</span>
          </button>
        </div>
      ) : null}

      {/* Mirrored inert top band (desktop infinite-loop only; omitted on mobile/reduced-motion) */}
      {!showBackToTop ? (
        <div
          ref={cloneRef}
          aria-hidden="true"
          data-d2c-loop-clone="true"
          className="relative pointer-events-none select-none overflow-hidden min-h-[112svh]"
          inert
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 z-20 bg-gradient-to-b from-[#f2efe8] via-[#f2efe8]/55 to-transparent"
          />
          {topBand}
        </div>
      ) : null}
    </div>
  );
}
