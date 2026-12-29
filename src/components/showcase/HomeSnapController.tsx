'use client';

import { useEffect, useRef } from 'react';
import { computeSnapStepTarget, easeInOutCubic } from './d2cMotionUtils';
import { useShowcase } from './ShowcaseContext';
import { useCompactStageLayout } from './usePhoneLayout';

export function HomeSnapController() {
  const { isOverlayOpen } = useShowcase();
  const compactLayout = useCompactStageLayout();
  const animatingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (compactLayout) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const getGeometry = () => {
      const hero = document.querySelector<HTMLElement>('[data-testid="d2c-room-wipe-hero"]');
      const footer = document.querySelector<HTMLElement>('[data-testid="d2c-footer"]');
      const stopEls = Array.from(
        document.querySelectorAll<HTMLElement>('[data-d2c-snap-section="true"]')
      );
      const stops = stopEls
        .map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))
        .sort((a, b) => a - b);
      const heroBottomY = hero
        ? Math.round(hero.getBoundingClientRect().top + window.scrollY + hero.offsetHeight)
        : stops[0] ?? 0;
      const footerStartY = footer
        ? Math.round(footer.getBoundingClientRect().top + window.scrollY)
        : Infinity;
      const continuousZones = Array.from(
        document.querySelectorAll<HTMLElement>('[data-d2c-continuous-zone="true"]')
      ).map((el) => {
        const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
        return { start: top, end: top + el.offsetHeight };
      });
      return { stops, heroBottomY, footerStartY, continuousZones };
    };

    const isInsideContinuousZone = (
      y: number,
      dir: 1 | -1,
      zones: Array<{ start: number; end: number }>
    ) => {
      const vh = window.innerHeight;
      for (const z of zones) {
        const scrollMax = z.end - vh;
        if (scrollMax <= z.start + 40) continue;
        // Let wheel/scroll flow continuously everywhere inside the scrub track
        if (dir > 0 && y >= z.start - 4 && y < scrollMax - 12) return true;
        if (dir < 0 && y > z.start + 24 && y <= scrollMax + 24) return true;
      }
      return false;
    };

    const animateScrollTo = (targetY: number, durationMs = 620) => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      const startY = window.scrollY;
      const diff = targetY - startY;
      if (Math.abs(diff) < 2) return;

      animatingRef.current = true;
      const startAt = performance.now();

      const step = (now: number) => {
        const elapsed = now - startAt;
        const t = Math.min(1, elapsed / durationMs);
        const eased = easeInOutCubic(t);
        window.scrollTo({ top: startY + diff * eased, behavior: 'instant' });
        if (t < 1) {
          rafRef.current = window.requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          window.setTimeout(() => {
            animatingRef.current = false;
          }, 90);
        }
      };

      rafRef.current = window.requestAnimationFrame(step);
    };

    let wheelAccum = 0;
    let wheelResetTimer: number | null = null;

    const onWheel = (e: WheelEvent) => {
      if (isOverlayOpen || window.innerWidth < 1024) return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 2) return;

      const { stops, heroBottomY, footerStartY, continuousZones } = getGeometry();
      if (stops.length === 0) return;

      const firstStop = stops[0];
      const lastStop = stops[stops.length - 1];
      const y = window.scrollY;
      const wheelDir: 1 | -1 = e.deltaY > 0 ? 1 : -1;

      // Never snap inside continuous-scroll scrub zones (e.g., 0-100 doodle journey)
      if (isInsideContinuousZone(y, wheelDir, continuousZones)) return;

      // Stay free-scrolling inside Hero above post-hero boundary
      const enteringPostHero = e.deltaY > 0 && y >= heroBottomY - window.innerHeight * 0.45 && y < firstStop - 40;
      const insidePostHero = y >= firstStop - 36 && y < footerStartY - window.innerHeight * 0.35;

      // Inside or near Footer: NEVER snap (lets loopback flow naturally)
      if (y >= lastStop + 24 && e.deltaY > 0) return;
      if (y >= footerStartY - 40 && e.deltaY > 0) return;

      if (!enteringPostHero && !insidePostHero) return;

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

      if (enteringPostHero && dir > 0) {
        animateScrollTo(firstStop, 640);
        return;
      }

      const target = computeSnapStepTarget({
        scrollY: y,
        direction: dir,
        stops,
        footerStartY,
      });

      if (target !== null) {
        animateScrollTo(target, 620);
      } else if (dir < 0 && y <= firstStop + 40) {
        // Release smoothly back into the bottom of the Hero
        animateScrollTo(Math.max(0, firstStop - window.innerHeight * 0.85), 560);
      } else if (dir > 0 && y >= lastStop - 40) {
        // Release smoothly toward the Footer (snap-free)
        animateScrollTo(Math.min(footerStartY, lastStop + window.innerHeight * 0.72), 560);
      }
    };

    // Fallback touch/scrollbar settle on desktop only (never hijack touch scrolling on <1024px or short screens)
    const onScroll = () => {
      if (animatingRef.current || isOverlayOpen || window.innerWidth < 1024 || window.innerHeight < 620) return;
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        if (animatingRef.current || isOverlayOpen || window.innerWidth < 1024 || window.innerHeight < 620) return;
        const { stops, footerStartY, continuousZones } = getGeometry();
        if (stops.length === 0) return;
        const y = window.scrollY;
        const firstStop = stops[0];
        const lastStop = stops[stops.length - 1];
        if (isInsideContinuousZone(y, 1, continuousZones) || isInsideContinuousZone(y, -1, continuousZones)) {
          return;
        }
        if (y < firstStop - 40 || y >= lastStop + 48 || y >= footerStartY - 80) return;

        let nearest = stops[0];
        let minDist = Math.abs(y - nearest);
        for (const s of stops) {
          const d = Math.abs(y - s);
          if (d < minDist) {
            minDist = d;
            nearest = s;
          }
        }
        if (minDist > 12 && minDist < window.innerHeight * 0.45) {
          animateScrollTo(nearest, 480);
        }
      }, 140);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
    };
  }, [isOverlayOpen, compactLayout]);

  return null;
}
