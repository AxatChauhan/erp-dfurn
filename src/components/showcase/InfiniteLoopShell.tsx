'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { shouldTriggerLoopWrap } from './d2cMotionUtils';
import { useShowcase } from './ShowcaseContext';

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
  const cloneRef = useRef<HTMLDivElement | null>(null);
  const lastWrapAtRef = useRef<number>(0);
  const prevScrollYRef = useRef<number>(0);
  const hashActiveRef = useRef<boolean>(false);
  const [wrapProgress, setWrapProgress] = useState<number>(0);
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
      const cloneHeight = Math.max(240, cloneEl.getBoundingClientRect().height);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const wrapLineY = Math.min(Math.max(120, cloneTop - 4), Math.max(120, maxScroll - 8));
      const wrapStart = Math.max(80, wrapLineY - Math.min(cloneHeight * 0.45, window.innerHeight * 0.45));
      const progress = Math.max(0, Math.min(1, (y - wrapStart) / Math.max(80, wrapLineY - wrapStart)));
      setWrapProgress(progress);

      if (
        shouldTriggerLoopWrap({
          scrollY: y,
          wrapLineY,
          lastWrapAt: lastWrapAtRef.current,
          now: performance.now(),
          locked: isOverlayOpen,
          hashActive: hashActiveRef.current,
          reducedMotion,
          scrollingDown,
        })
      ) {
        lastWrapAtRef.current = performance.now();
        prevScrollYRef.current = 0;
        setWrapProgress(0);
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isOverlayOpen, reducedMotion]);

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-white text-[#141311]">
      <main id="d2c-main-content">{children}</main>

      {footer}

      {/* Seamless loop transition cue */}
      <div
        aria-hidden="true"
        className="relative h-0.5 w-full bg-[#e6e3dd] overflow-hidden"
      >
        <div
          className="h-full bg-[#FF7700] origin-left transition-transform duration-150 ease-out"
          style={{ transform: `scaleX(${wrapProgress.toFixed(3)})` }}
        />
      </div>

      {reducedMotion ? (
        <div className="py-12 flex items-center justify-center bg-white border-t border-[#e6e3dd]">
          <button
            type="button"
            onClick={handleBackToTop}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-medium tracking-[0.08em] uppercase cursor-pointer transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to top</span>
          </button>
        </div>
      ) : null}

      {/* Mirrored inert top band so scrolling past footer loops smoothly back to top */}
      <div
        ref={cloneRef}
        aria-hidden="true"
        data-d2c-loop-clone="true"
        className="pointer-events-none select-none overflow-hidden min-h-[100svh]"
        inert
      >
        {topBand}
      </div>
    </div>
  );
}
