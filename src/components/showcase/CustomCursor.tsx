'use client';

import React, { useEffect, useRef } from 'react';

/**
 * GPU-accelerated custom architectural cursor for /showcase.
 * Activates only on fine-pointer devices when reduced-motion is off, mutating DOM refs
 * directly inside requestAnimationFrame for zero React re-render overhead.
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || prefersReduced) return;

    const rootEl = document.documentElement;
    rootEl.classList.add('dfurn-custom-cursor');

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let isVisible = false;
    let isPressed = false;
    let isInteractive = false;
    let activeLabel = '';
    let rafId = 0;

    const syncStyles = () => {
      const dot = dotRef.current;
      const ring = ringRef.current;
      const labelEl = labelRef.current;
      if (!dot || !ring || !labelEl) return;

      const opacity = isVisible ? '1' : '0';
      dot.style.opacity = opacity;
      ring.style.opacity = opacity;

      const pressScale = isPressed ? 0.78 : 1;
      const dotScale = activeLabel ? 0 : isInteractive ? 0.65 * pressScale : pressScale;

      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${dotScale})`;

      if (activeLabel) {
        ring.style.width = 'auto';
        ring.style.minWidth = '78px';
        ring.style.height = '32px';
        ring.style.padding = '0 12px';
        ring.style.backgroundColor = 'rgba(17, 17, 17, 0.92)';
        ring.style.borderColor = 'rgba(255, 119, 0, 0.85)';
        labelEl.textContent = activeLabel;
        labelEl.style.opacity = '1';
      } else {
        const size = isInteractive ? 44 : 32;
        ring.style.width = `${size}px`;
        ring.style.minWidth = `${size}px`;
        ring.style.height = `${size}px`;
        ring.style.padding = '0';
        ring.style.backgroundColor = isInteractive
          ? 'rgba(255, 119, 0, 0.14)'
          : 'rgba(255, 255, 255, 0.08)';
        ring.style.borderColor = isInteractive
          ? 'rgba(255, 119, 0, 0.9)'
          : 'rgba(17, 17, 17, 0.45)';
        labelEl.textContent = '';
        labelEl.style.opacity = '0';
      }

      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${pressScale})`;
    };

    const tick = () => {
      ringX += (targetX - ringX) * 0.18;
      ringY += (targetY - ringY) * 0.18;
      syncStyles();
      rafId = window.requestAnimationFrame(tick);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (!isVisible) {
        ringX = e.clientX;
        ringY = e.clientY;
        isVisible = true;
      }
      targetX = e.clientX;
      targetY = e.clientY;

      const el = e.target as HTMLElement | null;
      const labelTarget = el?.closest<HTMLElement>('[data-cursor]');
      const interactiveTarget = el?.closest<HTMLElement>('a, button, input, select, [role="button"]');
      activeLabel = labelTarget?.dataset.cursor || '';
      isInteractive = Boolean(interactiveTarget || labelTarget);
    };

    const handlePointerDown = () => {
      isPressed = true;
    };
    const handlePointerUp = () => {
      isPressed = false;
    };
    const handleMouseLeave = () => {
      isVisible = false;
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      rootEl.classList.remove('dfurn-custom-cursor');
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <>
      <style jsx global>{`
        @media (pointer: fine) and (prefers-reduced-motion: no-preference) {
          html.dfurn-custom-cursor,
          html.dfurn-custom-cursor * {
            cursor: none !important;
          }
        }
      `}</style>

      <div
        aria-hidden="true"
        ref={ringRef}
        className="pointer-events-none fixed top-0 left-0 z-[9999] hidden md:flex items-center justify-center rounded-full border backdrop-blur-[1px] transition-[width,height,background-color,border-color,opacity] duration-150 will-change-transform"
        style={{ opacity: 0, width: 32, height: 32 }}
      >
        <span
          ref={labelRef}
          className="text-[11px] font-semibold tracking-wide text-white whitespace-nowrap transition-opacity duration-150"
          style={{ opacity: 0 }}
        />
      </div>

      <div
        aria-hidden="true"
        ref={dotRef}
        className="pointer-events-none fixed top-0 left-0 z-[9999] hidden md:block w-2.5 h-2.5 rounded-full bg-[#FF7700] ring-2 ring-white/90 shadow-xs transition-opacity duration-150 will-change-transform"
        style={{ opacity: 0 }}
      />
    </>
  );
}
