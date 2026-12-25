'use client';

import React from 'react';
import { RoomWalkIntro } from './RoomWalkIntro';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { RoomWipeHero, RoomWipeHeroTopMirror } from './RoomWipeHero';
import { CategoryAccordionSection } from './CategoryAccordionSection';
import { BestsellersSection } from './BestsellersSection';
import { CraftProofReelSection } from './CraftProofReelSection';
import { BrandStoryAndSpacesSection } from './BrandStoryAndSpacesSection';
import { CustomizationFlexSection } from './CustomizationFlexSection';
import { ProcessJourneySection } from './ProcessJourneySection';
import { HomeSnapController } from './HomeSnapController';
import { D2cFooter } from './D2cFooter';
import { InfiniteLoopShell } from './InfiniteLoopShell';

export function ShowcaseClient() {
  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <RoomWalkIntro />
      <ShowcaseNavbar transparentAtTop />
      <HomeSnapController />

      <InfiniteLoopShell
        topBand={<RoomWipeHeroTopMirror />}
        footer={<D2cFooter />}
      >
        <RoomWipeHero />
        <CategoryAccordionSection />
        <BestsellersSection />
        <CraftProofReelSection />
        <BrandStoryAndSpacesSection />
        <CustomizationFlexSection />
        <ProcessJourneySection />
      </InfiniteLoopShell>
    </div>
  );
}
