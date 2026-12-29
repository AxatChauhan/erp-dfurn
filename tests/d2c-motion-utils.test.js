const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const utilsPath = path.join(ROOT, 'src/components/showcase/d2cMotionUtils.ts');

test('computeCipherFrame scrambles at progress 0, preserves spaces, and settles cleanly at 1', () => {
  const { computeCipherFrame } = require(utilsPath);
  const start = computeCipherFrame('Living room', 0, 7);
  assert.equal(start.length, 'Living room'.length);
  assert.equal(start[6], ' ');
  assert.notEqual(start, 'Living room');

  const mid = computeCipherFrame('Living room', 0.55, 7);
  assert.equal(mid.slice(0, 4), 'Livi');
  assert.equal(mid[6], ' ');

  const done = computeCipherFrame('Living room', 1, 7);
  assert.equal(done, 'Living room');
});

test('interpolateCountValue eases out monotonically from start to target', () => {
  const { interpolateCountValue } = require(utilsPath);
  assert.equal(interpolateCountValue(10000, 42900, 0), 10000);
  assert.equal(interpolateCountValue(10000, 42900, 1), 42900);
  const mid = interpolateCountValue(10000, 42900, 0.5);
  assert.ok(mid > 26450 && mid < 42900, `expected ease-out > midpoint, got ${mid}`);
  assert.equal(interpolateCountValue(50000, 20000, 1), 20000);
});

test('computeNavbarHidden hides on scroll down past 80px and stays pinned for overlays/focus/scroll-up', () => {
  const { computeNavbarHidden } = require(utilsPath);
  assert.equal(
    computeNavbarHidden({ scrollY: 160, prevScrollY: 140, currentlyHidden: false, overlayOpen: false, headerFocused: false }),
    true
  );
  assert.equal(
    computeNavbarHidden({ scrollY: 130, prevScrollY: 160, currentlyHidden: true, overlayOpen: false, headerFocused: false }),
    false
  );
  assert.equal(
    computeNavbarHidden({ scrollY: 40, prevScrollY: 100, currentlyHidden: true, overlayOpen: false, headerFocused: false }),
    false
  );
  // Small bounce (< 6px) preserves previous state
  assert.equal(
    computeNavbarHidden({ scrollY: 144, prevScrollY: 140, currentlyHidden: false, overlayOpen: false, headerFocused: false }),
    false
  );
  assert.equal(
    computeNavbarHidden({ scrollY: 138, prevScrollY: 140, currentlyHidden: true, overlayOpen: false, headerFocused: false }),
    true
  );
  // Pinned when overlay open or focused
  assert.equal(
    computeNavbarHidden({ scrollY: 300, prevScrollY: 220, currentlyHidden: true, overlayOpen: true, headerFocused: false }),
    false
  );
  assert.equal(
    computeNavbarHidden({ scrollY: 300, prevScrollY: 220, currentlyHidden: true, overlayOpen: false, headerFocused: true }),
    false
  );
});

test('shouldTriggerLoopWrap respects threshold, cooldown, locks, hash navigation, downward scroll, and reduced motion', () => {
  const { shouldTriggerLoopWrap } = require(utilsPath);
  const base = {
    scrollY: 4200,
    wrapLineY: 4000,
    lastWrapAt: 1000,
    now: 1600,
    locked: false,
    hashActive: false,
    reducedMotion: false,
    scrollingDown: true,
  };
  assert.equal(shouldTriggerLoopWrap(base), true);
  assert.equal(shouldTriggerLoopWrap({ ...base, scrollingDown: false }), false);
  assert.equal(shouldTriggerLoopWrap({ ...base, scrollY: 3900 }), false);
  assert.equal(shouldTriggerLoopWrap({ ...base, now: 1200 }), false);
  assert.equal(shouldTriggerLoopWrap({ ...base, locked: true }), false);
  assert.equal(shouldTriggerLoopWrap({ ...base, hashActive: true }), false);
  assert.equal(shouldTriggerLoopWrap({ ...base, reducedMotion: true }), false);
});

test('computeRoomWipeState clamps indices and ramps empty-to-furnished wipe inside each room', () => {
  const { computeRoomWipeState } = require(utilsPath);
  const start = computeRoomWipeState(0, 5);
  assert.equal(start.roomIndex, 0);
  assert.equal(start.wipeProgress, 0);

  const midRoom0 = computeRoomWipeState(0.1, 5);
  assert.equal(midRoom0.roomIndex, 0);
  assert.ok(midRoom0.wipeProgress > 0.4 && midRoom0.wipeProgress < 1);

  const room2 = computeRoomWipeState(0.45, 5);
  assert.equal(room2.roomIndex, 2);
  assert.ok(room2.wipeProgress >= 0 && room2.wipeProgress <= 1);

  const end = computeRoomWipeState(1.2, 5);
  assert.equal(end.roomIndex, 4);
  assert.equal(end.wipeProgress, 1);
});

test('formatDimensionsMm formats L × B × H mm with Breadth label', () => {
  const { formatDimensionsMm } = require(utilsPath);
  assert.equal(formatDimensionsMm(1400, 700, 750), 'L 1400 × B 700 × H 750 mm');
  assert.equal(formatDimensionsMm(2250.4, 960.2, 740.8), 'L 2250 × B 960 × H 741 mm');
});

test('computeSnapStepTarget snaps forward/backward through post-hero stops and releases cleanly into hero or footer', () => {
  const { computeSnapStepTarget } = require(utilsPath);
  const stops = [3000, 3800, 4600, 5400];
  const footerStartY = 6100;

  // Scrolling down from inside post-hero snaps to next stop
  assert.equal(computeSnapStepTarget({ scrollY: 3000, direction: 1, stops, footerStartY }), 3800);
  // Near last stop scrolling down releases into footer (returns null -> free scroll to footer & loop)
  assert.equal(computeSnapStepTarget({ scrollY: 5400, direction: 1, stops, footerStartY }), null);
  // Inside footer scrolling down returns null (never snap on footer)
  assert.equal(computeSnapStepTarget({ scrollY: 6200, direction: 1, stops, footerStartY }), null);
  // Scrolling up from stop[1] goes to stop[0]
  assert.equal(computeSnapStepTarget({ scrollY: 3800, direction: -1, stops, footerStartY }), 3000);
  // Scrolling up from stop[0] releases back to hero (returns null)
  assert.equal(computeSnapStepTarget({ scrollY: 3000, direction: -1, stops, footerStartY }), null);
  // Scrolling up from top of footer returns smoothly to last snap stop
  assert.equal(computeSnapStepTarget({ scrollY: 6150, direction: -1, stops, footerStartY }), 5400);
});

test('computeWrappedSlideIndex wraps gallery indices continuously in either direction', () => {
  const { computeWrappedSlideIndex } = require(utilsPath);
  assert.equal(computeWrappedSlideIndex(0, 5, 1), 1);
  assert.equal(computeWrappedSlideIndex(4, 5, 1), 0);
  assert.equal(computeWrappedSlideIndex(0, 5, -1), 4);
  assert.equal(computeWrappedSlideIndex(2, 1, 1), 0);
  assert.equal(computeWrappedSlideIndex(0, 0, 1), 0);
});

test('resolveCalloutDirection keeps callout popups oriented inward away from stage edges', () => {
  const { resolveCalloutDirection } = require(utilsPath);
  // Right-edge arm pin must always flip popup left (sideLeft=true)
  assert.deepEqual(resolveCalloutDirection(0.84, 0.56), { sideLeft: true, dropDown: false });
  // Left-edge base pin must always open right (sideLeft=false)
  assert.deepEqual(resolveCalloutDirection(0.22, 0.77), { sideLeft: false, dropDown: false });
  // High top backrest pin drops downward so popup stays inside plane
  assert.deepEqual(resolveCalloutDirection(0.36, 0.28), { sideLeft: false, dropDown: true });
});

test('computeJourneyDoodleState maps 0-100 progress to milestone index, stroke offset, and reached stops', () => {
  const { computeJourneyDoodleState } = require(utilsPath);
  const start = computeJourneyDoodleState(0);
  assert.equal(start.activeIndex, 0);
  assert.equal(start.pathDashOffset, start.pathTotalLength);
  assert.deepEqual(start.milestoneReached, [true, false, false, false, false]);

  const mid = computeJourneyDoodleState(50);
  assert.equal(mid.activeIndex, 2);
  assert.ok(mid.pathDashOffset > 0 && mid.pathDashOffset < mid.pathTotalLength);
  assert.deepEqual(mid.milestoneReached, [true, true, true, false, false]);

  const end = computeJourneyDoodleState(100);
  assert.equal(end.activeIndex, 4);
  assert.equal(end.pathDashOffset, 0);
  assert.deepEqual(end.milestoneReached, [true, true, true, true, true]);
});

test('computeContinuousDoodleScroll and computeKineticBandOffset interpolate smoothly across 0..1', () => {
  const { computeContinuousDoodleScroll, computeKineticBandOffset } = require(utilsPath);
  const s0 = computeContinuousDoodleScroll(0, 1200, 2400);
  const sMid = computeContinuousDoodleScroll(0.5, 1200, 2400);
  const s1 = computeContinuousDoodleScroll(1, 1200, 2400);

  assert.equal(s0.panX, 0);
  assert.equal(s0.pathDashOffset, 2400);
  assert.equal(s0.counterPct, 0);

  assert.equal(sMid.panX, 600);
  assert.equal(sMid.pathDashOffset, 1200);
  assert.equal(sMid.counterPct, 50);
  assert.ok(sMid.loomDrawFraction > 0 && sMid.loomDrawFraction <= 1);

  assert.equal(s1.panX, 1200);
  assert.equal(s1.pathDashOffset, 0);
  assert.equal(s1.counterPct, 100);
  assert.equal(s1.sunBeamScale, 1);

  assert.equal(computeKineticBandOffset(0, 160), -160);
  assert.equal(computeKineticBandOffset(0.5, 160), 0);
  assert.equal(computeKineticBandOffset(1, 160), 160);

  // Verify sequential literal-scene activation across continuous progress
  const p20 = computeContinuousDoodleScroll(0.2, 1200, 2400);
  const p40 = computeContinuousDoodleScroll(0.4, 1200, 2400);
  const p65 = computeContinuousDoodleScroll(0.65, 1200, 2400);
  const p85 = computeContinuousDoodleScroll(0.85, 1200, 2400);
  assert.ok(p20.sketchDrawFraction > 0.5 && p20.caliperDrawFraction < 0.2);
  assert.ok(p40.caliperDrawFraction > 0.6 && p40.loomDrawFraction < 0.2);
  assert.ok(p65.loomDrawFraction > 0.8 && p65.crateDrawFraction < 0.3);
  assert.ok(p85.crateDrawFraction > 0.8 && p85.sunBeamScale < 0.5);
});

test('isPhoneViewport detects portrait phones and coarse landscape phones while preserving tablets and desktops', () => {
  const { isPhoneViewport, selectHeroRooms } = require(utilsPath);
  assert.equal(isPhoneViewport({ width: 320, height: 568, coarsePointer: true }), true);
  assert.equal(isPhoneViewport({ width: 375, height: 812, coarsePointer: true }), true);
  assert.equal(isPhoneViewport({ width: 844, height: 390, coarsePointer: true }), true);
  assert.equal(isPhoneViewport({ width: 768, height: 1024, coarsePointer: true }), false);
  assert.equal(isPhoneViewport({ width: 1280, height: 720, coarsePointer: false }), false);

  const rooms = ['living', 'bedroom', 'outdoor', 'wfh', 'foyers'];
  assert.deepEqual(selectHeroRooms(rooms, true), ['living']);
  assert.deepEqual(selectHeroRooms(rooms, false), rooms);
});

test('single-category mobile hero maps scroll progress 0..1 cleanly onto room 0', () => {
  const { computeRoomWipeState } = require(utilsPath);
  assert.deepEqual(computeRoomWipeState(0, 1), {
    roomIndex: 0,
    wipeProgress: 0,
    roomTransitionProgress: 0,
  });
  assert.deepEqual(computeRoomWipeState(0.6, 1), {
    roomIndex: 0,
    wipeProgress: 0.6,
    roomTransitionProgress: 0,
  });
  assert.deepEqual(computeRoomWipeState(1, 1), {
    roomIndex: 0,
    wipeProgress: 1,
    roomTransitionProgress: 0,
  });
});

test('computeHeroStageStops yields clean Unfurnished (0) and Furnished (1) stops per room', () => {
  const { computeHeroStageStops, computeRoomWipeState } = require(utilsPath);

  const mobileStops = computeHeroStageStops(0, 520, 1);
  assert.deepEqual(mobileStops, [0, 520]);
  assert.equal(computeRoomWipeState(mobileStops[0] / 520, 1).wipeProgress, 0);
  assert.equal(computeRoomWipeState(mobileStops[1] / 520, 1).wipeProgress, 1);

  const totalScrollable = 3780;
  const desktopStops = computeHeroStageStops(0, totalScrollable, 5);
  assert.equal(desktopStops.length, 10);
  for (let i = 0; i < 5; i += 1) {
    const emptyState = computeRoomWipeState(desktopStops[i * 2] / totalScrollable, 5);
    const furnishedState = computeRoomWipeState(desktopStops[i * 2 + 1] / totalScrollable, 5);
    assert.equal(emptyState.roomIndex, i);
    assert.equal(emptyState.wipeProgress, 0);
    assert.equal(emptyState.roomTransitionProgress, 0);
    assert.equal(furnishedState.roomIndex, i);
    assert.equal(furnishedState.wipeProgress, 1);
    assert.equal(furnishedState.roomTransitionProgress, 0);
  }
});

test('computeLinearStageStops computes exact Y stops from stage fractions', () => {
  const { computeLinearStageStops } = require(utilsPath);
  const stops = computeLinearStageStops(5940, 1152, [0, 1 / 3, 2 / 3, 1]);
  assert.deepEqual(stops, [5940, 6324, 6708, 7092]);
});

test('portrait hero focal framing & mobile sticky stage eligibility behave accurately', () => {
  const { getPortraitHeroFocalPosition, shouldUseStickyStages } = require(utilsPath);
  assert.equal(shouldUseStickyStages(568), true);
  assert.equal(shouldUseStickyStages(812), true);
  assert.equal(shouldUseStickyStages(720), true);
  assert.equal(shouldUseStickyStages(390), false);
  assert.equal(shouldUseStickyStages(500), false);

  assert.equal(getPortraitHeroFocalPosition('living'), '7% 76%');
  assert.equal(getPortraitHeroFocalPosition('foyers'), '22% 70%');
  assert.equal(getPortraitHeroFocalPosition('bedroom'), '50% 60%');
});

test('computeStageSettleTarget snaps mobile Hero, CraftProof, BrandStory, and ProcessJourney while keeping Bestsellers free-scrolling', () => {
  const { computeStageSettleTarget, computeLinearStageStops } = require(utilsPath);
  const craftStops = computeLinearStageStops(3200, 1000, [0, 1 / 3, 2 / 3, 1]); // [3200, 3533, 3867, 4200]
  const storyStops = computeLinearStageStops(5100, 1000, [0, 1 / 3, 2 / 3, 1]);
  const journeyStops = computeLinearStageStops(7000, 1100, [0, 0.18, 0.34, 0.51, 0.67, 0.84, 1]);
  const baseInput = {
    heroTopY: 0,
    heroBottomY: 1340,
    heroScrollable: 528,
    heroRoomCount: 1,
    heroStops: [0, 528],
    tracks: [
      { top: 3200, bottom: 5012, scrollable: 1000, stops: craftStops },
      { top: 5100, bottom: 6912, scrollable: 1000, stops: storyStops },
      { top: 7000, bottom: 8912, scrollable: 1100, stops: journeyStops },
    ],
    singleStops: [1340, 2100, 6200],
    allStops: [0, 528, 1340, 2100, ...craftStops, ...storyStops, 6200, ...journeyStops],
    firstPostStop: 1340,
    footerStartY: 9100,
    viewportHeight: 812,
    isDesktop: false,
  };

  // Hero midway -> settles to Furnished (528)
  assert.equal(computeStageSettleTarget({ ...baseInput, scrollY: 340 }), 528);

  // CraftProof midway between stage 1 (3200) and stage 2 (3533) -> settles cleanly to closest stage
  assert.equal(computeStageSettleTarget({ ...baseInput, scrollY: 3420 }), 3533);

  // BrandStory midway between chapter 2 (5433) and chapter 3 (5767) -> settles to chapter 3 (5767)
  assert.equal(computeStageSettleTarget({ ...baseInput, scrollY: 5650 }), 5767);

  // ProcessJourney midway between 0.34 (7374) and 0.51 (7561) -> settles to 7561
  assert.equal(computeStageSettleTarget({ ...baseInput, scrollY: 7500 }), 7561);

  // Free-scrolling inside tall Bestsellers grid (far from single stop 2100) -> null
  assert.equal(computeStageSettleTarget({ ...baseInput, scrollY: 2520 }), null);

  // Past last stop into footer -> null
  assert.equal(computeStageSettleTarget({ ...baseInput, scrollY: 8600 }), null);
});
