'use client';

import React, { useEffect, useRef } from 'react';

/**
 * Stemless #FF7700 orange arrowhead cursor with a round tip click circle on click.
 * Activates only on fine-pointer desktop devices when reduced-motion is off.
 */
export function CustomCursor() {
  const arrowRef = useRef<HTMLDivElement | null>(null);
  const rippleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || prefersReduced) return;

    const rootEl = document.documentElement;
    rootEl.classList.add('dfurn-custom-cursor');

    let x = -100;
    let y = -100;
    let visible = false;
    let pressed = false;
    let hoveringInteractive = false;
    let rafId = 0;

    const renderArrow = () => {
      rafId = 0;
      const arrow = arrowRef.current;
      if (!arrow) return;
      arrow.style.opacity = visible ? '1' : '0';
      const scale = pressed ? 0.86 : hoveringInteractive ? 1.12 : 1;
      arrow.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    };

    const scheduleRender = () => {
      if (!rafId) rafId = window.requestAnimationFrame(renderArrow);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      x = e.clientX;
      y = e.clientY;
      visible = true;
      const el = e.target as HTMLElement | null;
      hoveringInteractive = Boolean(el?.closest('a, button, input, select, [role="button"], [data-cursor]'));
      scheduleRender();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      x = e.clientX;
      y = e.clientY;
      pressed = true;
      scheduleRender();

      const ripple = rippleRef.current;
      if (ripple) {
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        ripple.classList.remove('dfurn-tip-ripple-active');
        void ripple.offsetWidth;
        ripple.classList.add('dfurn-tip-ripple-active');
      }
    };

    const handlePointerUp = () => {
      pressed = false;
      scheduleRender();
    };

    const handleMouseLeave = () => {
      visible = false;
      scheduleRender();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      rootEl.classList.remove('dfurn-custom-cursor');
      if (rafId) window.cancelAnimationFrame(rafId);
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
        @keyframes dfurnTipRipple {
          0% {
            opacity: 0.95;
            transform: translate(-50%, -50%) scale(0.35);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(1.75);
          }
        }
        .dfurn-tip-ripple-active {
          animation: dfurnTipRipple 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Round circle at the tip when clicked */}
      <div
        aria-hidden="true"
        ref={rippleRef}
        className="pointer-events-none fixed top-0 left-0 z-[9998] hidden md:block w-6 h-6 rounded-full border-2 border-[#FF7700] bg-[#FF7700]/20 opacity-0 will-change-transform"
      />

      {/* Stemless #FF7700 orange arrowhead cursor */}
      <div
        aria-hidden="true"
        ref={arrowRef}
        className="pointer-events-none fixed top-0 left-0 z-[9999] hidden md:block origin-top-left transition-transform duration-75 will-change-transform drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]"
        style={{ opacity: 0 }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path
            d="M2.5 2.5L21 9.8L12.6 13.1L9.2 21.5L2.5 2.5Z"
            fill="#FF7700"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </>
  );
}
