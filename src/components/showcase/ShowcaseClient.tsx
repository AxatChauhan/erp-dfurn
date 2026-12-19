'use client';

import React from 'react';
import { RoomWalkIntro } from './RoomWalkIntro';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { RoomWipeHero, RoomWipeHeroTopMirror } from './RoomWipeHero';
import { CategoryAccordionSection } from './CategoryAccordionSection';
import { OutdoorRigiditySection } from './OutdoorRigiditySection';
import { BestsellersSection } from './BestsellersSection';
import { CustomizationFlexSection } from './CustomizationFlexSection';
import { ProcessJourneySection } from './ProcessJourneySection';
import { D2cFooter } from './D2cFooter';
import { InfiniteLoopShell } from './InfiniteLoopShell';

export function ShowcaseClient() {
  return (
    <div className="min-h-screen bg-[#fbf7ef] text-[#141311]">
      <RoomWalkIntro />
      <ShowcaseNavbar transparentAtTop />

      <InfiniteLoopShell
        topBand={<RoomWipeHeroTopMirror />}
        footer={<D2cFooter />}
      >
        <RoomWipeHero />
        <CategoryAccordionSection />
        <OutdoorRigiditySection />
        <BestsellersSection />
        <CustomizationFlexSection />
        <ProcessJourneySection />
      </InfiniteLoopShell>
    </div>
  );
}
