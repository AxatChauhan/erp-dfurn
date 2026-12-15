'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

export interface PointerTiltOptions {
  perspective?: number;
  maxRotateX?: number;
  maxRotateY?: number;
  maxTranslateX?: number;
  maxTranslateY?: number;
  translateZ?: number;
  hoverScale?: number;
}

/**
 * Shared rAF-throttled 3D pointer tilt hook with reduced-motion, coarse-pointer,
 * and zero-dimension rect guards.
 */
export function usePointerTilt({
  perspective = 900,
  maxRotateX = 6,
  maxRotateY = 8,
  maxTranslateX = 8,
  maxTranslateY = 6,
  translateZ = 14,
  hoverScale = 1.05,
}: PointerTiltOptions = {}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0, active: false });

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const canTilt = () => {
    if (typeof window === 'undefined') return false;
    const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return Boolean(fine && !reduced);
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!canTilt() || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        setTilt({
          rx: Number((-ny * maxRotateX).toFixed(2)),
          ry: Number((nx * maxRotateY).toFixed(2)),
          tx: Number((nx * maxTranslateX).toFixed(2)),
          ty: Number((ny * maxTranslateY).toFixed(2)),
          active: true,
        });
      });
    },
    [maxRotateX, maxRotateY, maxTranslateX, maxTranslateY]
  );

  const handlePointerLeave = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTilt({ rx: 0, ry: 0, tx: 0, ty: 0, active: false });
  }, []);

  const transformStyle = tilt.active
    ? `perspective(${perspective}px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${tilt.tx}px, ${tilt.ty}px, ${translateZ}px) scale(${hoverScale})`
    : `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) translate3d(0px, 0px, 0px) scale(1)`;

  return {
    stageRef,
    isActive: tilt.active,
    transformStyle,
    transitionStyle: tilt.active
      ? 'transform 90ms ease-out'
      : 'transform 400ms cubic-bezier(0.22, 1, 0.36, 1)',
    handlePointerMove,
    handlePointerLeave,
  };
}
