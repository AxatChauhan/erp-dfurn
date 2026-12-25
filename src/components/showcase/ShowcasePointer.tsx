'use client';

import React, { useEffect, useRef, useState } from 'react';

interface ClickBurst {
  id: number;
  x: number;
  y: number;
}

/**
 * Lightweight stemless D'furn orange (#FF7700) architectural arrow pointer with
 * a crisp non-bouncing click reticle burst on pointerdown.
 * Desktop fine-pointer only; respects prefers-reduced-motion: reduce.
 */
export function ShowcasePointer() {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [clicking, setClicking] = useState(false);
  const [bursts, setBursts] = useState<ClickBurst[]>([]);
  const burstIdRef = useRef(0);

  useEffect(() => {
    const fineMq = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    const reducedMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => {
      const ok = Boolean(fineMq?.matches) && !Boolean(reducedMq?.matches);
      setEnabled(ok);
      document.documentElement.classList.toggle('df-pointer-active', ok);
    };
    sync();
    fineMq?.addEventListener?.('change', sync);
    reducedMq?.addEventListener?.('change', sync);
    return () => {
      fineMq?.removeEventListener?.('change', sync);
      reducedMq?.removeEventListener?.('change', sync);
      document.documentElement.classList.remove('df-pointer-active');
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let raf = 0;
    let nextX = -100;
    let nextY = -100;

    const flush = () => {
      raf = 0;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      nextX = e.clientX;
      nextY = e.clientY;
      setVisible(true);
      if (!raf) raf = window.requestAnimationFrame(flush);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      setClicking(true);
      const id = ++burstIdRef.current;
      setBursts((prev) => [...prev.slice(-3), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 320);
    };

    const onUp = () => setClicking(false);
    const onLeave = () => setVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[120] overflow-hidden">
      {/* Crisp expanding reticle click pulse (zero bounce) */}
      {bursts.map((b) => (
        <div
          key={b.id}
          style={{ left: b.x, top: b.y }}
          className="df-pointer-click-burst fixed -translate-x-1/2 -translate-y-1/2"
        />
      ))}

      {/* Medium stemless chevron/arrowhead in #FF7700 */}
      <div
        ref={cursorRef}
        style={{ opacity: visible ? 1 : 0, left: -3, top: -3 }}
        className="fixed will-change-transform transition-opacity duration-150"
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 20 20"
          fill="none"
          className={`transition-transform duration-75 ease-out origin-[3px_3px] drop-shadow-[0_1px_3px_rgba(20,19,17,0.3)] ${
            clicking ? 'scale-[0.84]' : 'scale-100'
          }`}
        >
          {/* Sleek stemless architectural arrow dart (notch-back chevron head) */}
          <path
            d="M 2.5 2.5 L 16.5 8.2 L 9.4 10.1 L 7.4 17.2 Z"
            fill="#FF7700"
            stroke="#ffffff"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
