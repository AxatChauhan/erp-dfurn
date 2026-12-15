'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import type { RigidityPoint } from './showcaseData';

export interface RigidityMacroSectionProps {
  points: RigidityPoint[];
}

/**
 * Outdoor Furniture Rigidity Macro Section (Reference 2 / Oakywood Ergonomics style):
 * two-tone negative-space headline + 3 pulsing hotspot points inspecting structural rigidity.
 */
export function RigidityMacroSection({ points }: RigidityMacroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activePoint = points[activeIndex] ?? points[0];

  return (
    <section id="sec-rigidity" className="relative overflow-hidden bg-[#EDEDEB]">
      <div className="relative h-[320px] sm:h-[540px]">
        <Image
          src="/showcase/rigidity-macro.jpg"
          alt="D-furn welded aluminum outdoor frame, braided rope tension weave, and weather-resistant cushion macro"
          fill
          quality={80}
          sizes="100vw"
          className="object-cover object-[78%_center] sm:object-center"
        />

        <div className="sm:hidden absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#EDEDEB]/90 via-[#EDEDEB]/55 to-transparent pointer-events-none z-[5]" />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 pt-6 sm:pt-14 pointer-events-none">
          <h2 className="text-3xl sm:text-5xl font-medium tracking-tight leading-[1.06] text-[#111111] max-w-md">
            High-grade
            <br />
            <span className="text-[#B86330] sm:text-[#C27848]">outdoor rigidity.</span>
          </h2>
        </div>

        {points.map((pt, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={pt.id}
              type="button"
              data-cursor="Inspect"
              aria-label={`Inspect ${pt.title}`}
              aria-pressed={isSelected}
              onClick={() => setActiveIndex(idx)}
              style={{ left: `${pt.xPercent}%`, top: `${pt.yPercent}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full backdrop-blur-sm border flex items-center justify-center transition cursor-pointer motion-safe:animate-pulse ${
                isSelected
                  ? 'bg-white/75 border-black ring-2 ring-black/25 scale-110'
                  : 'bg-white/40 border-white/80 hover:bg-white/65'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-white shadow" />
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-0 sm:absolute sm:left-10 sm:bottom-8 z-20 sm:max-w-sm">
        <div className="bg-white/95 backdrop-blur-md border border-black/10 rounded-xl p-4 shadow-xl space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FF7700]">
              {activePoint.badge}
            </span>
            <div className="flex gap-1">
              {points.map((pt, idx) => (
                <button
                  key={pt.id}
                  type="button"
                  aria-label={`Select rigidity point ${idx + 1}`}
                  aria-pressed={idx === activeIndex}
                  onClick={() => setActiveIndex(idx)}
                  className={`w-5 h-5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                    idx === activeIndex
                      ? 'bg-black text-white'
                      : 'bg-[#F4F3ED] text-[#111111] hover:bg-black/10'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </div>
          <h3 className="text-sm font-semibold text-[#111111]">{activePoint.title}</h3>
          <p className="text-xs text-[#4B4B4B] leading-relaxed">{activePoint.description}</p>
        </div>
      </div>
    </section>
  );
}
