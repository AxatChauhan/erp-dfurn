'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { formatInr } from './quotePricing';
import {
  captureTriggerOrigin,
  computeClampedOriginVars,
  type TriggerOrigin,
} from './originUtils';

export { captureTriggerOrigin, computeClampedOriginVars, type TriggerOrigin };

/**
 * Keeps an overlay/dialog/drawer mounted during its ~175ms exit transition
 * so exits animate cleanly (~30% faster than 250ms entries), while unmounting
 * immediately when prefers-reduced-motion: reduce is active.
 */
export function useAnimatedPresence(open: boolean, exitMs = 175) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      const raf = window.requestAnimationFrame(() => {
        setRendered(true);
        setClosing(false);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    if (!rendered) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const raf = window.requestAnimationFrame(() => {
        setClosing(false);
        setRendered(false);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const startRaf = window.requestAnimationFrame(() => setClosing(true));
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, exitMs);

    return () => {
      window.cancelAnimationFrame(startRaf);
      window.clearTimeout(timer);
    };
  }, [open, rendered, exitMs]);

  return { shouldRender: open || rendered, isClosing: !open && closing };
}

/**
 * Non-blocking focus ring that pulses at the clicked button/link location
 * so the user maintains visual tracking when a new overlay or page opens.
 */
export function OriginBeaconLayer({ beacon }: { beacon: TriggerOrigin | null }) {
  if (!beacon) return null;
  return (
    <span
      key={beacon.timestamp}
      aria-hidden="true"
      className="df-origin-beacon"
      style={{ left: `${beacon.x}px`, top: `${beacon.y}px` }}
    />
  );
}

/**
 * Blurred icon crossfade (filter: blur(4px) + opacity) between two icon states.
 */
export interface MorphIconProps {
  swapped: boolean;
  primary: React.ReactNode;
  secondary: React.ReactNode;
  className?: string;
}

export function MorphIcon({
  swapped,
  primary,
  secondary,
  className = 'w-4 h-4',
}: MorphIconProps) {
  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <span
        aria-hidden={swapped}
        className={`absolute inset-0 flex items-center justify-center df-icon-layer ${
          swapped ? 'df-icon-layer-out' : 'df-icon-layer-active'
        }`}
      >
        {primary}
      </span>
      <span
        aria-hidden={!swapped}
        className={`absolute inset-0 flex items-center justify-center df-icon-layer ${
          swapped ? 'df-icon-layer-active' : 'df-icon-layer-out'
        }`}
      >
        {secondary}
      </span>
    </span>
  );
}

/**
 * Brief confirmation pulse state for "Pulse to confirm" micro-interactions.
 */
export function usePulseConfirm(durationMs = 1100) {
  const [confirmed, setConfirmed] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerConfirm = useCallback(() => {
    setConfirmed(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setConfirmed(false);
    }, durationMs);
  }, [durationMs]);

  return { confirmed, triggerConfirm };
}

/**
 * Global Rolling Number component:
 * - format="int": vertical odometer slot roll using CSS ::before { content: attr(data-prev) }
 *   so DOM textContent stays exact for tests and screen readers.
 * - format="inr": smooth rAF ease-out Indian Rupee interpolation + directional settle.
 */
export interface RollingNumberProps {
  value: number;
  format?: 'int' | 'inr';
  prefix?: string;
  suffix?: string;
  className?: string;
}

function formatNumberValue(val: number, format: 'int' | 'inr'): string {
  if (format === 'inr') return formatInr(val);
  const safe = Number.isFinite(val) ? Math.round(val) : 0;
  return String(safe);
}

export function RollingNumber({
  value,
  format = 'int',
  prefix = '',
  suffix = '',
  className = '',
}: RollingNumberProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [slotAnim, setSlotAnim] = useState<{
    prevText: string;
    dir: 'up' | 'down';
    tick: number;
  } | null>(null);

  const committedRef = useRef(value);
  const tickRef = useRef(0);

  useEffect(() => {
    const startVal = committedRef.current;
    if (value === startVal) return;

    const dir: 'up' | 'down' = value >= startVal ? 'up' : 'down';
    const prevFormatted = formatNumberValue(startVal, format);
    committedRef.current = value;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const raf = window.requestAnimationFrame(() => {
        setDisplayValue(value);
        setSlotAnim(null);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    if (format === 'inr' && Math.abs(value - startVal) > 5) {
      const durationMs = 280;
      const startTime = performance.now();
      let rafId = 0;

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.round(startVal + (value - startVal) * eased);
        setDisplayValue(current);
        if (t < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(value);
        }
      };

      rafId = window.requestAnimationFrame(step);
      return () => window.cancelAnimationFrame(rafId);
    }

    tickRef.current += 1;
    const currentTick = tickRef.current;
    const raf = window.requestAnimationFrame(() => {
      setDisplayValue(value);
      setSlotAnim({ prevText: prevFormatted, dir, tick: currentTick });
    });
    const clearTimer = window.setTimeout(() => {
      setSlotAnim((prev) => (prev?.tick === currentTick ? null : prev));
    }, 260);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(clearTimer);
    };
  }, [value, format]);

  const currentText = formatNumberValue(displayValue, format);

  if (slotAnim && format === 'int') {
    const prevChars = slotAnim.prevText.padStart(currentText.length, ' ');
    return (
      <span className={`df-roll-slot tabular-nums ${className}`}>
        {prefix}
        {currentText.split('').map((ch, idx) => {
          const prevCh = prevChars[idx] ?? '';
          const changed = prevCh !== ch;
          return (
            <span
              key={`${slotAnim.tick}-${idx}`}
              data-prev={changed ? prevCh.trim() : undefined}
              data-dir={changed ? slotAnim.dir : undefined}
              className={changed ? 'df-roll-digit' : undefined}
            >
              {ch}
            </span>
          );
        })}
        {suffix}
      </span>
    );
  }

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {currentText}
      {suffix}
    </span>
  );
}

/**
 * Smooth product finish/color crossfade stage:
 * Keeps a single <img> in DOM (preserving Playwright selectors and .df-ph parallax)
 * while fading/blurring out the outgoing swatch via CSS background-image ghost span.
 */
export interface CrossfadeProductImageProps {
  src: string;
  alt: string;
  sizes: string;
  preload?: boolean;
  quality?: number;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  onAspectMeasured?: (aspect: number) => void;
}

export function CrossfadeProductImage({
  src,
  alt,
  sizes,
  preload = false,
  quality = 85,
  width,
  height,
  fill = true,
  className = '',
  onAspectMeasured,
}: CrossfadeProductImageProps) {
  const [outgoingSrc, setOutgoingSrc] = useState<string | null>(null);
  const lastSrcRef = useRef(src);
  const [hasTransitioned, setHasTransitioned] = useState(false);

  useEffect(() => {
    const previous = lastSrcRef.current;
    if (previous === src) return;
    lastSrcRef.current = src;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    const raf = window.requestAnimationFrame(() => {
      setOutgoingSrc(previous);
      setHasTransitioned(true);
    });
    const timer = window.setTimeout(() => {
      setOutgoingSrc(null);
    }, 230);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [src]);

  const outgoingIsPng = outgoingSrc ? outgoingSrc.toLowerCase().endsWith('.png') : false;

  return (
    <>
      {outgoingSrc && (
        <span
          aria-hidden="true"
          style={{ backgroundImage: `url("${outgoingSrc}")` }}
          className={`absolute inset-0 bg-contain bg-center bg-no-repeat pointer-events-none df-swatch-ghost-out ${
            outgoingIsPng ? 'df-ph-multiply' : ''
          }`}
        />
      )}
      {fill ? (
        <Image
          key={src}
          src={src}
          alt={alt}
          fill
          preload={preload}
          quality={quality}
          sizes={sizes}
          onLoad={(e) => {
            if (onAspectMeasured && e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalHeight > 0) {
              onAspectMeasured(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight);
            }
          }}
          className={`${className} ${hasTransitioned ? 'df-swatch-in' : ''}`}
        />
      ) : (
        <Image
          key={src}
          src={src}
          alt={alt}
          width={width ?? 480}
          height={height ?? 300}
          preload={preload}
          quality={quality}
          onLoad={(e) => {
            if (onAspectMeasured && e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalHeight > 0) {
              onAspectMeasured(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight);
            }
          }}
          className={`${className} ${hasTransitioned ? 'df-swatch-in' : ''}`}
        />
      )}
    </>
  );
}
