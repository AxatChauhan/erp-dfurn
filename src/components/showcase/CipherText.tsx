'use client';

import React, { useEffect, useRef, useState } from 'react';
import { computeCipherFrame } from './d2cMotionUtils';

export interface CipherTextProps {
  text: string;
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'div';
  className?: string;
  triggerKey?: string | number;
  inView?: boolean;
  durationMs?: number;
}

/**
 * Transitions text from cryptic glyphs into crisp final copy on mount,
 * viewport entry, or whenever `text` / `triggerKey` changes. Screen readers
 * always receive the final readable text.
 */
export function CipherText({
  text,
  as = 'span',
  className = '',
  triggerKey,
  inView = false,
  durationMs = 340,
}: CipherTextProps) {
  const [display, setDisplay] = useState<string>(text);
  const [armed, setArmed] = useState<boolean>(!inView);
  const rootRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const seedRef = useRef<number>(1);

  useEffect(() => {
    if (!inView || armed) return;
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      const id = window.requestAnimationFrame(() => setArmed(true));
      return () => window.cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setArmed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, armed]);

  useEffect(() => {
    if (!armed) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !text) {
      const id = window.requestAnimationFrame(() => setDisplay(text));
      return () => window.cancelAnimationFrame(id);
    }

    seedRef.current += 7;
    const seed = seedRef.current;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / Math.max(80, durationMs));
      setDisplay(computeCipherFrame(text, progress, seed));
      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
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
  }, [text, triggerKey, armed, durationMs]);

  const Tag = as;
  return (
    <Tag ref={rootRef as React.RefObject<never>} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{display}</span>
    </Tag>
  );
}
