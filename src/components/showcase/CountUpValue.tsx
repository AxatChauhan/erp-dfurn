'use client';

import React, { useEffect, useRef, useState } from 'react';
import { interpolateCountValue } from './d2cMotionUtils';

export interface CountUpNumberProps {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  padStart?: number;
  decimals?: number;
  indianGrouping?: boolean;
  className?: string;
}

function formatDisplayNumber(
  num: number,
  options: {
    prefix?: string;
    suffix?: string;
    padStart?: number;
    decimals?: number;
    indianGrouping?: boolean;
  }
): string {
  const { prefix = '', suffix = '', padStart = 0, decimals = 0, indianGrouping = false } = options;
  let core: string;
  if (indianGrouping) {
    core = Math.round(num).toLocaleString('en-IN');
  } else if (decimals > 0) {
    core = num.toFixed(decimals);
  } else {
    core = String(Math.round(num));
    if (padStart > 0) core = core.padStart(padStart, '0');
  }
  return `${prefix}${core}${suffix}`;
}

export function CountUpNumber({
  value,
  durationMs = 460,
  prefix = '',
  suffix = '',
  padStart = 0,
  decimals = 0,
  indianGrouping = false,
  className = '',
}: CountUpNumberProps) {
  const [rendered, setRendered] = useState<number>(value);
  const prevValueRef = useRef<number>(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = prevValueRef.current;
    prevValueRef.current = value;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || from === value) {
      const id = window.requestAnimationFrame(() => setRendered(value));
      return () => window.cancelAnimationFrame(id);
    }

    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / Math.max(80, durationMs));
      setRendered(interpolateCountValue(from, value, progress));
      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        setRendered(value);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, durationMs]);

  return (
    <span className={`tabular-nums ${className}`}>
      {formatDisplayNumber(rendered, { prefix, suffix, padStart, decimals, indianGrouping })}
    </span>
  );
}

export interface CountUpPriceProps {
  value: number;
  tone?: 'dark' | 'light';
  className?: string;
}

/**
 * Shimmering specular price component using Indian ₹ formatting and count-up
 * interpolation. Strictly reserved for Product Cards, PDP body, PDP sticky
 * Add-to-Cart bar, and Cart drawer.
 */
export function CountUpPrice({
  value,
  tone = 'dark',
  className = '',
}: CountUpPriceProps) {
  return (
    <span
      data-d2c-price="true"
      className={`df-price-shimmer ${
        tone === 'light' ? 'df-price-shimmer-light' : ''
      } ${className}`}
    >
      <CountUpNumber value={value} prefix="₹" indianGrouping durationMs={420} />
    </span>
  );
}
