'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { RIGIDITY_CALLOUTS, type RigidityPoint } from './showcaseData';
import { StageCraftOverlay } from './StageCraftOverlay';

export interface RigidityMacroSectionProps {
  points: RigidityPoint[];
}

/**
 * Outdoor Furniture Rigidity Macro Section using the unified StageCraftOverlay
 * hairline pinpoint connectors, continuous nearest-part hover tracking, and
 * Apple-style frosted glass Info Pop-Up cards.
 */
export function RigidityMacroSection({ points }: RigidityMacroSectionProps) {
  const callouts =
    points.length === RIGIDITY_CALLOUTS.length
      ? points.map((pt, idx) => ({
          id: ['base', 'arm', 'seat'][idx] ?? `rig-${pt.id}`,
          part: pt.title,
          detail: pt.description,
          x: pt.xPercent / 100,
          y: pt.yPercent / 100,
          ...(idx === 0 ? { dy: 1 as const } : {}),
        }))
      : RIGIDITY_CALLOUTS;

  const [activeId, setActiveId] = useState<string>(callouts[0]?.id ?? 'base');

  return (
    <section id="sec-rigidity" className="relative overflow-hidden bg-[#EDEDEB]">
      <div className="relative h-[430px] sm:h-auto sm:aspect-video sm:w-full sm:max-w-[calc(min(84svh,640px)*16/9)] mx-auto">
        <Image
          src="/showcase/rigidity-macro.jpg"
          alt="D-furn welded aluminum outdoor frame, braided rope tension weave, and weather-resistant cushion macro"
          fill
          quality={85}
          sizes="(max-width: 1680px) 100vw, 1280px"
          className="object-cover object-[68%_center] sm:object-center"
        />

        <div className="hidden sm:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#EDEDEB] to-transparent pointer-events-none z-[5]" />
        <div className="hidden sm:block absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#EDEDEB] to-transparent pointer-events-none z-[5]" />
        <div className="sm:hidden absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#EDEDEB]/90 via-[#EDEDEB]/55 to-transparent pointer-events-none z-[5]" />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 pt-6 sm:pt-14 pointer-events-none">
          <h2 className="text-3xl sm:text-5xl font-medium tracking-tight leading-[1.06] text-[#1c1b19] max-w-md">
            High-grade
            <br />
            <span className="text-[#B86330] sm:text-[#C27848]">outdoor rigidity.</span>
          </h2>
        </div>

        <StageCraftOverlay
          layout="cover"
          imageAspect={1344 / 756}
          rootClassName="max-sm:[--ox:0.68]"
          defaultInspect={true}
          title="outdoor rigidity"
          callouts={callouts}
          activeCalloutId={activeId}
          onActiveChange={(callout) => setActiveId(callout.id)}
        />
      </div>
    </section>
  );
}
