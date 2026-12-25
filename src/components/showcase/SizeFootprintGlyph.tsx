import React from 'react';
import type { ChaiseSide, SizeFootprintShape } from './d2cHybridEngine';

/**
 * Refined overhead architectural furniture plan illustrations
 * showing sculpted bolsters, arms, piped cushion divisions, and chaise orientation.
 */
export function SizeFootprintGlyph({
  shape,
  chaiseSide = 'left',
  active = false,
}: {
  shape: SizeFootprintShape;
  chaiseSide?: ChaiseSide;
  active?: boolean;
}) {
  const stroke = active ? '#141311' : '#3a3630';
  const fillBody = active ? 'rgba(255, 119, 0, 0.08)' : 'rgba(20, 19, 17, 0.035)';
  const fillCushion = active ? 'rgba(20, 19, 17, 0.08)' : 'rgba(255, 255, 255, 0.85)';
  const fillBolster = active ? '#FF7700' : '#7a746a';

  if (shape === 'l') {
    const chaiseLeft = chaiseSide === 'left';
    return (
      <svg
        width="44"
        height="28"
        viewBox="0 0 44 28"
        fill="none"
        aria-hidden="true"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'scale-105' : 'scale-100'
        }`}
      >
        {chaiseLeft ? (
          <>
            {/* L-Shape shell */}
            <path
              d="M4 5.5 C4 4.1 5.1 3 6.5 3 H37.5 C38.9 3 40 4.1 40 5.5 V13.5 C40 14.9 38.9 16 37.5 16 H17.5 V22.5 C17.5 23.9 16.4 25 15 25 H6.5 C5.1 25 4 23.9 4 22.5 Z"
              fill={fillBody}
              stroke={stroke}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {/* Backrest bolster rail */}
            <rect x="6" y="4.2" width="32" height="3" rx="1.5" fill={fillBolster} opacity={active ? 0.92 : 0.45} />
            {/* Side armrests */}
            <rect x="4.8" y="6.5" width="2.4" height="16.5" rx="1.2" fill={fillCushion} stroke={stroke} strokeWidth="0.85" />
            <rect x="36.8" y="6.5" width="2.4" height="8" rx="1.2" fill={fillCushion} stroke={stroke} strokeWidth="0.85" />
            {/* Seat cushions + extended chaise cushion */}
            <rect x="8.2" y="8.2" width="8.5" height="15.3" rx="1.6" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
            <rect x="17.7" y="8.2" width="8.8" height="6.6" rx="1.5" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
            <rect x="27.4" y="8.2" width="8.6" height="6.6" rx="1.5" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
          </>
        ) : (
          <>
            <path
              d="M4 5.5 C4 4.1 5.1 3 6.5 3 H37.5 C38.9 3 40 4.1 40 5.5 V22.5 C40 23.9 38.9 25 37.5 25 H29 C27.6 25 26.5 23.9 26.5 22.5 V16 H6.5 C5.1 16 4 14.9 4 13.5 Z"
              fill={fillBody}
              stroke={stroke}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <rect x="6" y="4.2" width="32" height="3" rx="1.5" fill={fillBolster} opacity={active ? 0.92 : 0.45} />
            <rect x="4.8" y="6.5" width="2.4" height="8" rx="1.2" fill={fillCushion} stroke={stroke} strokeWidth="0.85" />
            <rect x="36.8" y="6.5" width="2.4" height="16.5" rx="1.2" fill={fillCushion} stroke={stroke} strokeWidth="0.85" />
            <rect x="8" y="8.2" width="8.6" height="6.6" rx="1.5" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
            <rect x="17.5" y="8.2" width="8.8" height="6.6" rx="1.5" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
            <rect x="27.3" y="8.2" width="8.5" height="15.3" rx="1.6" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
          </>
        )}
      </svg>
    );
  }

  if (shape === 'daybed') {
    return (
      <svg
        width="44"
        height="28"
        viewBox="0 0 44 28"
        fill="none"
        aria-hidden="true"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'scale-105' : 'scale-100'
        }`}
      >
        <rect x="5" y="4" width="34" height="20" rx="7" fill={fillBody} stroke={stroke} strokeWidth="1.25" />
        <rect x="7.5" y="6" width="29" height="16" rx="5" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
        <rect x="10.5" y="7.8" width="9.5" height="4.2" rx="2" fill={fillBolster} opacity={active ? 0.88 : 0.4} />
        <rect x="24" y="7.8" width="9.5" height="4.2" rx="2" fill={fillBolster} opacity={active ? 0.88 : 0.4} />
      </svg>
    );
  }

  if (shape === 'chair') {
    return (
      <svg
        width="36"
        height="28"
        viewBox="0 0 36 28"
        fill="none"
        aria-hidden="true"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'scale-105' : 'scale-100'
        }`}
      >
        <rect x="7" y="4" width="22" height="20" rx="6" fill={fillBody} stroke={stroke} strokeWidth="1.25" />
        <path d="M10.5 7.2 Q18 5.2 25.5 7.2" stroke={fillBolster} strokeWidth="2.4" strokeLinecap="round" opacity={active ? 0.92 : 0.5} />
        <rect x="11" y="9.5" width="14" height="11.5" rx="3" fill={fillCushion} stroke={stroke} strokeWidth="0.9" />
      </svg>
    );
  }

  if (shape === 'table') {
    return (
      <svg
        width="40"
        height="28"
        viewBox="0 0 40 28"
        fill="none"
        aria-hidden="true"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'scale-105' : 'scale-100'
        }`}
      >
        <rect x="5" y="5" width="30" height="18" rx="4" fill={fillBody} stroke={stroke} strokeWidth="1.25" />
        <rect x="8.5" y="8" width="23" height="12" rx="2.5" fill={fillCushion} stroke={stroke} strokeWidth="0.85" />
        <circle cx="11" cy="14" r="1" fill={fillBolster} opacity={active ? 0.9 : 0.4} />
        <circle cx="29" cy="14" r="1" fill={fillBolster} opacity={active ? 0.9 : 0.4} />
      </svg>
    );
  }

  // Linear sofas: 2-Seater, 3-Seater, 4-Seater with sculpted arms, backrest rail, and padded seat cushions
  const cushionCount = shape === '2s' ? 2 : shape === '4s' ? 4 : 3;
  const totalWidth = shape === '2s' ? 26 : shape === '4s' ? 38 : 32;
  const x0 = (44 - totalWidth) / 2;
  const armW = 2.6;
  const innerX = x0 + armW + 1.1;
  const innerW = totalWidth - (armW + 1.1) * 2;
  const gap = 1.0;
  const cushionW = (innerW - gap * (cushionCount - 1)) / cushionCount;

  return (
    <svg
      width="44"
      height="28"
      viewBox="0 0 44 28"
      fill="none"
      aria-hidden="true"
      className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        active ? 'scale-105' : 'scale-100'
      }`}
    >
      {/* Sculpted outer sofa silhouette */}
      <rect
        x={x0}
        y="5.5"
        width={totalWidth}
        height="17"
        rx="3.2"
        fill={fillBody}
        stroke={stroke}
        strokeWidth="1.25"
      />
      {/* Backrest bolster cushion rail */}
      <rect
        x={innerX}
        y="7"
        width={innerW}
        height="3.2"
        rx="1.5"
        fill={fillBolster}
        opacity={active ? 0.92 : 0.45}
      />
      {/* Left & Right armrests */}
      <rect
        x={x0 + 0.9}
        y="7.8"
        width={armW}
        height="12.6"
        rx="1.2"
        fill={fillCushion}
        stroke={stroke}
        strokeWidth="0.85"
      />
      <rect
        x={x0 + totalWidth - armW - 0.9}
        y="7.8"
        width={armW}
        height="12.6"
        rx="1.2"
        fill={fillCushion}
        stroke={stroke}
        strokeWidth="0.85"
      />
      {/* Individual tailored seat cushions */}
      {Array.from({ length: cushionCount }, (_, i) => {
        const cx = innerX + i * (cushionW + gap);
        return (
          <rect
            key={i}
            x={cx}
            y="11"
            width={cushionW}
            height="9.4"
            rx="1.6"
            fill={fillCushion}
            stroke={stroke}
            strokeWidth="0.9"
          />
        );
      })}
    </svg>
  );
}
