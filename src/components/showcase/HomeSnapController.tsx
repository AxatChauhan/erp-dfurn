'use client';

import { useEffect, useRef } from 'react';
import {
  computeHeroStageStops,
  computeLinearStageStops,
  computeRoomWipeState,
  computeSnapStepTarget,
  easeInOutCubic,
} from './d2cMotionUtils';
import { useShowcase } from './ShowcaseContext';
import { useCompactStageLayout } from './usePhoneLayout';

/**
 * Unified stage-snap controller for the showcase home page:
 * - Hero (RoomWipeHero): snaps cleanly to Unfurnished (0%) and Furnished (100%) stages per room
 *   on both desktop wheel and mobile touch/drag release.
 * - All post-hero sections & multi-stage tracks (Craft Proof, Brand Story, Process Journey):
 *   snaps stage-by-stage on desktop wheel & scroll settle without stopping mid-morph,
 *   while leaving Footer + Loopback completely free-scrolling.
 */
export function HomeSnapController() {
  const { isOverlayOpen } = useShowcase();
  const compactLayout = useCompactStageLayout();
  const animatingRef = useRef(false);
  const animStepYRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const touchActiveRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const getGeometry = () => {
      const hero = document.querySelector<HTMLElement>('[data-testid="d2c-room-wipe-hero"]');
      const footer = document.querySelector<HTMLElement>('[data-testid="d2c-footer"]');
      const vh = window.innerHeight || 720;

      let heroStops: number[] = [];
      let heroTopY = 0;
      let heroScrollable = 0;
      let heroRoomCount = 1;
      let heroBottomY = 0;

      if (hero) {
        heroTopY = Math.round(hero.getBoundingClientRect().top + window.scrollY);
        heroScrollable = Math.max(0, hero.offsetHeight - vh);
        heroRoomCount = Math.max(1, Number(hero.getAttribute('data-room-count') || '1') || 1);
        heroStops = computeHeroStageStops(heroTopY, heroScrollable, heroRoomCount);
        heroBottomY = heroTopY + hero.offsetHeight;
      }

      const postStops: number[] = [];
      const stopEls = Array.from(
        document.querySelectorAll<HTMLElement>('[data-d2c-snap-section="true"]')
      );
      for (const el of stopEls) {
        const elTop = Math.round(el.getBoundingClientRect().top + window.scrollY);
        const fractionsRaw = el.getAttribute('data-d2c-stage-fractions');
        const scrollable = Math.max(0, el.offsetHeight - vh);
        if (!compactLayout && fractionsRaw && scrollable > 40) {
          const fractions = fractionsRaw
            .split(',')
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isFinite(n));
          if (fractions.length > 0) {
            postStops.push(...computeLinearStageStops(elTop, scrollable, fractions));
            continue;
          }
        }
        postStops.push(elTop);
      }

      const rawCombined = [...heroStops, ...postStops].sort((a, b) => a - b);
      const stops: number[] = [];
      for (const s of rawCombined) {
        if (stops.length === 0 || s - stops[stops.length - 1] > 12) {
          stops.push(s);
        }
      }

      const firstPostStop = postStops.length > 0 ? Math.min(...postStops) : heroBottomY;
      const footerStartY = footer
        ? Math.round(footer.getBoundingClientRect().top + window.scrollY)
        : Infinity;

      return {
        stops,
        heroStops,
        heroTopY,
        heroScrollable,
        heroRoomCount,
        heroBottomY,
        firstPostStop,
        footerStartY,
      };
    };

    const stopAnimation = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      animatingRef.current = false;
      animStepYRef.current = null;
    };

    const animateScrollTo = (targetY: number, durationMs = 540) => {
      stopAnimation();
      const startY = window.scrollY;
      const diff = targetY - startY;
      if (Math.abs(diff) < 2) return;

      animatingRef.current = true;
      animStepYRef.current = startY;
      const startAt = performance.now();

      const step = (now: number) => {
        // Abort cleanly if an external programmatic scroll jumped elsewhere
        if (
          animStepYRef.current !== null &&
          Math.abs(window.scrollY - animStepYRef.current) > 72
        ) {
          stopAnimation();
          return;
        }
        const elapsed = now - startAt;
        const t = Math.min(1, elapsed / durationMs);
        const eased = easeInOutCubic(t);
        const nextY = Math.round(startY + diff * eased);
        animStepYRef.current = nextY;
        window.scrollTo({ top: nextY, behavior: 'instant' });
        if (t < 1) {
          rafRef.current = window.requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          animStepYRef.current = null;
          window.setTimeout(() => {
            animatingRef.current = false;
          }, 80);
        }
      };

      rafRef.current = window.requestAnimationFrame(step);
    };

    let wheelAccum = 0;
    let wheelResetTimer: number | null = null;

    const onWheel = (e: WheelEvent) => {
      if (compactLayout || isOverlayOpen || window.innerWidth < 1024) return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 2) return;

      const { stops, footerStartY } = getGeometry();
      if (stops.length === 0) return;

      const firstStop = stops[0];
      const lastStop = stops[stops.length - 1];
      const y = window.scrollY;

      // Never snap inside or near Footer (lets Footer + InfiniteLoopShell flow freely)
      if (y >= lastStop + 24 && e.deltaY > 0) return;
      if (y >= footerStartY - 40 && e.deltaY > 0) return;
      if (y <= firstStop + 8 && e.deltaY < 0) return;

      e.preventDefault();
      if (animatingRef.current) return;

      wheelAccum += e.deltaY;
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
      wheelResetTimer = window.setTimeout(() => {
        wheelAccum = 0;
      }, 140);

      if (Math.abs(wheelAccum) < 16) return;

      const dir: 1 | -1 = wheelAccum > 0 ? 1 : -1;
      wheelAccum = 0;

      const target = computeSnapStepTarget({
        scrollY: y,
        direction: dir,
        stops,
        footerStartY,
      });

      if (target !== null) {
        animateScrollTo(target, 540);
      } else if (dir > 0 && y >= lastStop - 36) {
        animateScrollTo(Math.min(footerStartY, lastStop + window.innerHeight * 0.72), 540);
      }
    };

    const runHeroOrStageSettle = () => {
      if (animatingRef.current || isOverlayOpen || touchActiveRef.current) return;
      const {
        stops,
        heroStops,
        heroTopY,
        heroScrollable,
        heroRoomCount,
        heroBottomY,
        firstPostStop,
        footerStartY,
      } = getGeometry();
      const y = window.scrollY;

      // Inside Hero (desktop & mobile touch): never leave hero half-wiped between Unfurnished and Furnished
      if (heroStops.length > 0 && heroScrollable > 20 && y < firstPostStop - 24) {
        if (y > heroTopY + heroScrollable + 20 && y >= heroBottomY - window.innerHeight * 0.45) {
          // Released in the exit apron toward Category section on mobile/desktop -> settle cleanly
          const distToFurnished = Math.abs(y - heroStops[heroStops.length - 1]);
          const distToCat = Math.abs(y - firstPostStop);
          animateScrollTo(distToCat <= distToFurnished ? firstPostStop : heroStops[heroStops.length - 1], 420);
          return;
        }
        const p = Math.max(0, Math.min(1, (y - heroTopY) / heroScrollable));
        const wipeState = computeRoomWipeState(p, heroRoomCount);
        const onHoldPlateau =
          (wipeState.wipeProgress <= 0.02 || wipeState.wipeProgress >= 0.98) &&
          wipeState.roomTransitionProgress <= 0.02;
        if (onHoldPlateau) return;

        let nearestHero = heroStops[0];
        let minDist = Math.abs(y - nearestHero);
        for (const s of heroStops) {
          const d = Math.abs(y - s);
          if (d < minDist) {
            minDist = d;
            nearestHero = s;
          }
        }
        if (minDist > 16) {
          animateScrollTo(nearestHero, 420);
        }
        return;
      }

      // Post-hero desktop stage settle (disabled on mobile/compact layouts so stacked cards scroll freely)
      if (compactLayout || window.innerWidth < 1024 || window.innerHeight < 620) return;
      if (stops.length === 0) return;
      const lastStop = stops[stops.length - 1];
      if (y >= lastStop + 48 || y >= footerStartY - 80) return;

      let nearest = stops[0];
      let minDist = Math.abs(y - nearest);
      for (const s of stops) {
        const d = Math.abs(y - s);
        if (d < minDist) {
          minDist = d;
          nearest = s;
        }
      }
      if (minDist > 42 && minDist < window.innerHeight * 0.45) {
        animateScrollTo(nearest, 460);
      }
    };

    const scheduleSettle = (delayMs = 200) => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(runHeroOrStageSettle, delayMs);
    };

    const onScroll = () => {
      if (animatingRef.current || isOverlayOpen) return;
      scheduleSettle(200);
    };

    const onTouchStart = () => {
      touchActiveRef.current = true;
      stopAnimation();
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };

    const onTouchEnd = () => {
      touchActiveRef.current = false;
      scheduleSettle(120);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      stopAnimation();
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
    };
  }, [isOverlayOpen, compactLayout]);

  return null;
}
