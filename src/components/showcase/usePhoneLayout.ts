'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  COMPACT_STAGE_MEDIA_QUERY,
  PHONE_MEDIA_QUERY,
  PORTRAIT_PHONE_MEDIA_QUERY,
  PORTRAIT_VIEWPORT_MEDIA_QUERY,
  SHORT_STAGE_MEDIA_QUERY,
} from './d2cMotionUtils';

/**
 * SSR-safe media query hook backed by React 19 useSyncExternalStore.
 * Server snapshot always returns `serverFallback` (default false) to avoid hydration mismatches.
 */
export function useMediaMatches(query: string, serverFallback = false): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) {
        return () => {};
      }
      const mql = window.matchMedia(query);
      const handler = () => onStoreChange();
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    },
    () => {
      if (typeof window === 'undefined' || !window.matchMedia) {
        return serverFallback;
      }
      return window.matchMedia(query).matches;
    },
    () => serverFallback
  );
}

/**
 * True for portrait phones (< 768px) and coarse-pointer landscape phones (max-height <= 500px).
 */
export function usePhoneLayout(): boolean {
  return useMediaMatches(PHONE_MEDIA_QUERY, false);
}

/**
 * True for tablets/phones (< 1024px) or short landscape viewports (< 620px height)
 * where desktop-only features like the full-height infinite loopback strip are disabled.
 */
export function useCompactStageLayout(): boolean {
  return useMediaMatches(COMPACT_STAGE_MEDIA_QUERY, false);
}

/**
 * True only when the viewport is too short vertically (< 540px, e.g. landscape phones)
 * to hold a 100svh sticky stage without clipping. Portrait phones (320x568, 375x812)
 * keep sticky stage tracks active so scroll animations progress and snap cleanly.
 */
export function useDisableStickyStageLayout(): boolean {
  return useMediaMatches(SHORT_STAGE_MEDIA_QUERY, false);
}

/**
 * True on portrait phones (< 768px and taller than wide).
 */
export function usePortraitPhoneLayout(): boolean {
  return useMediaMatches(PORTRAIT_PHONE_MEDIA_QUERY, false);
}

/**
 * True on any portrait screen (taller than wide).
 */
export function usePortraitViewport(): boolean {
  return useMediaMatches(PORTRAIT_VIEWPORT_MEDIA_QUERY, false);
}

/**
 * Debounces rapid user input (such as search queries) before firing network requests.
 */
export function useDebouncedValue<T>(value: T, delayMs = 280): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
