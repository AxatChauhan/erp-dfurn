const CIPHER_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+#';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Computes one deterministic frame of a cryptic-to-text decode animation.
 * Preserves whitespace so multi-word headings keep stable line breaks.
 */
export function computeCipherFrame(
  targetText: string,
  progress: number,
  seed = 1
): string {
  const p = clamp01(progress);
  if (p >= 1) return targetText;
  const len = targetText.length;
  if (len === 0) return '';

  const revealedCount = Math.floor(p * len);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    const ch = targetText[i];
    if (ch === ' ' || ch === '\n' || ch === '·' || ch === '–' || ch === '×') {
      out += ch;
      continue;
    }
    if (i < revealedCount) {
      out += ch;
    } else {
      const idx = Math.floor(pseudoRandom(seed + i * 19 + Math.floor(p * 17) * 7) * CIPHER_GLYPHS.length);
      out += CIPHER_GLYPHS[idx];
    }
  }
  return out;
}

/**
 * Smooth ease-out cubic interpolation for counting numbers and prices.
 */
export function interpolateCountValue(
  from: number,
  to: number,
  progress: number
): number {
  const p = clamp01(progress);
  if (p === 0) return from;
  if (p === 1) return to;
  const eased = 1 - Math.pow(1 - p, 3);
  return from + (to - from) * eased;
}

export interface NavbarHiddenInput {
  scrollY: number;
  prevScrollY: number;
  currentlyHidden: boolean;
  overlayOpen: boolean;
  headerFocused: boolean;
}

/**
 * Determines whether the fixed D2C navbar should slide out of view.
 * Always reveals near top, on upward scroll, when an overlay is open,
 * or while keyboard focus is inside the header landmark.
 */
export function computeNavbarHidden(state: NavbarHiddenInput): boolean {
  if (state.overlayOpen || state.headerFocused) return false;
  if (state.scrollY <= 48) return false;

  const delta = state.scrollY - state.prevScrollY;
  if (delta > 6 && state.scrollY > 80) return true;
  if (delta < -6) return false;
  return state.currentlyHidden;
}

export interface LoopWrapInput {
  scrollY: number;
  wrapLineY: number;
  lastWrapAt: number;
  now: number;
  locked: boolean;
  hashActive: boolean;
  reducedMotion: boolean;
  scrollingDown: boolean;
}

/**
 * Guards seamless endless-loop page wrapping against upward reversals,
 * cooldown ping-pong, open modals/drawers, hash navigation, and reduced motion.
 */
export function shouldTriggerLoopWrap(state: LoopWrapInput): boolean {
  if (state.locked || state.hashActive || state.reducedMotion) return false;
  if (!state.scrollingDown) return false;
  if (state.now - state.lastWrapAt < 400) return false;
  return state.scrollY >= state.wrapLineY;
}

export interface RoomWipeState {
  roomIndex: number;
  wipeProgress: number;
  roomTransitionProgress: number;
}

/**
 * Maps normalized scroll progress [0..1] across `roomCount` rooms.
 * Within each room segment:
 *  - 0.00..0.18 holds the empty room
 *  - 0.18..0.72 scrubs the horizontal empty-to-furnished wipe (0 -> 1)
 *  - 0.72..1.00 holds furnished and eases into the next empty room
 */
export function computeRoomWipeState(
  normalizedProgress: number,
  roomCount: number
): RoomWipeState {
  if (roomCount <= 1) {
    return { roomIndex: 0, wipeProgress: clamp01(normalizedProgress), roomTransitionProgress: 0 };
  }
  const p = clamp01(normalizedProgress);
  if (p >= 1) {
    return { roomIndex: roomCount - 1, wipeProgress: 1, roomTransitionProgress: 0 };
  }
  const scaled = p * roomCount;
  const roomIndex = Math.min(roomCount - 1, Math.floor(scaled));
  const local = scaled - roomIndex;

  const wipeProgress = clamp01((local - 0.18) / 0.54);
  const roomTransitionProgress =
    roomIndex < roomCount - 1 ? clamp01((local - 0.78) / 0.22) : 0;

  return { roomIndex, wipeProgress, roomTransitionProgress };
}

/**
 * Locked D'furn dimension format: always L × B × H mm (B = Breadth).
 */
export function formatDimensionsMm(l: number, b: number, h: number): string {
  return `L ${Math.round(l)} × B ${Math.round(b)} × H ${Math.round(h)} mm`;
}

export function easeInOutCubic(t: number): number {
  const p = clamp01(t);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

export interface SnapStepInput {
  scrollY: number;
  direction: 1 | -1;
  stops: number[];
  footerStartY: number;
  tolerancePx?: number;
}

/**
 * Resolves the next/previous post-hero snap target Y position.
 * Returns null when releasing upward back into the hero or downward into
 * the snap-free footer & endless loopback zone.
 */
export function computeSnapStepTarget(input: SnapStepInput): number | null {
  const { scrollY, direction, stops, footerStartY, tolerancePx = 36 } = input;
  if (stops.length === 0) return null;

  const firstStop = stops[0];
  const lastStop = stops[stops.length - 1];

  if (direction > 0) {
    if (scrollY >= lastStop - tolerancePx || scrollY >= footerStartY - tolerancePx) {
      return null;
    }
    for (const stop of stops) {
      if (stop > scrollY + tolerancePx) {
        return stop;
      }
    }
    return null;
  }

  // Scrolling up
  if (scrollY <= firstStop + tolerancePx) {
    return null;
  }
  for (let i = stops.length - 1; i >= 0; i -= 1) {
    if (stops[i] < scrollY - tolerancePx) {
      return stops[i];
    }
  }
  return null;
}

/**
 * Generates pure Unfurnished (wipeProgress = 0) and Furnished (wipeProgress = 1)
 * scroll Y stage stops for RoomWipeHero across `roomCount` rooms.
 */
export function computeHeroStageStops(
  heroTop: number,
  totalScrollable: number,
  roomCount: number
): number[] {
  const safeTop = Number.isFinite(heroTop) ? heroTop : 0;
  const safeScroll = Math.max(0, Number.isFinite(totalScrollable) ? totalScrollable : 0);
  if (roomCount <= 1) {
    return [Math.round(safeTop), Math.round(safeTop + safeScroll)];
  }
  const stops: number[] = [];
  for (let i = 0; i < roomCount; i += 1) {
    const emptyLocal = i === 0 ? 0 : 0.06;
    const furnishedLocal = 0.76;
    stops.push(Math.round(safeTop + ((i + emptyLocal) / roomCount) * safeScroll));
    stops.push(Math.round(safeTop + ((i + furnishedLocal) / roomCount) * safeScroll));
  }
  return stops;
}

/**
 * Maps fractional progress values [0..1] into concrete document scroll Y stops
 * for multi-stage scroll-driven sections (Craft Proof, Brand Story, Process Journey).
 */
export function computeLinearStageStops(
  sectionTop: number,
  scrollableHeight: number,
  fractions: number[]
): number[] {
  const safeTop = Number.isFinite(sectionTop) ? sectionTop : 0;
  const safeScroll = Math.max(0, Number.isFinite(scrollableHeight) ? scrollableHeight : 0);
  return fractions.map((f) => Math.round(safeTop + clamp01(f) * safeScroll));
}

/**
 * Wraps carousel indices seamlessly between 0 and totalSlides - 1.
 */
export function computeWrappedSlideIndex(
  currentIndex: number,
  totalSlides: number,
  delta: number
): number {
  if (!Number.isFinite(totalSlides) || totalSlides <= 1) return 0;
  const safeCurrent = Number.isFinite(currentIndex) ? Math.trunc(currentIndex) : 0;
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return (((safeCurrent + safeDelta) % totalSlides) + totalSlides) % totalSlides;
}

/**
 * Chooses the elbow/popup quadrant so StageCraftOverlay cards point inward
 * away from stage edges and never clip past the container.
 */
export function resolveCalloutDirection(
  px: number,
  py: number,
  dx?: -1 | 1,
  dy?: -1 | 1
): { sideLeft: boolean; dropDown: boolean } {
  let sideLeft: boolean;
  if (px >= 0.56) {
    sideLeft = true;
  } else if (px <= 0.34) {
    sideLeft = false;
  } else if (dx === -1 || dx === 1) {
    sideLeft = dx === -1;
  } else {
    sideLeft = px > 0.48;
  }

  let dropDown: boolean;
  if (py <= 0.38) {
    dropDown = true;
  } else if (py >= 0.68) {
    dropDown = false;
  } else if (dy === 1 || dy === -1) {
    dropDown = dy === 1;
  } else {
    dropDown = py < 0.44;
  }

  return { sideLeft, dropDown };
}

export interface JourneyDoodleState {
  activeIndex: number;
  pathTotalLength: number;
  pathDashOffset: number;
  milestoneReached: boolean[];
}

/**
 * Computes stroke-dashoffset & station activation for the 0-100 architectural doodle journey.
 */
export function computeJourneyDoodleState(
  progressPct: number,
  pathTotalLength = 960
): JourneyDoodleState {
  const clamped = Number.isFinite(progressPct) ? Math.max(0, Math.min(100, progressPct)) : 0;
  const fraction = clamped / 100;
  const thresholds = [0, 25, 50, 75, 100];
  let activeIndex = 0;
  for (let i = 0; i < thresholds.length; i += 1) {
    if (clamped >= thresholds[i] - 8) activeIndex = i;
  }
  if (clamped === 0) activeIndex = 0;
  if (clamped === 100) activeIndex = 4;

  const milestoneReached = thresholds.map((t) => clamped >= t);
  return {
    activeIndex,
    pathTotalLength,
    pathDashOffset: Math.round((1 - fraction) * pathTotalLength * 100) / 100,
    milestoneReached,
  };
}

export interface ContinuousDoodleScrollState {
  progress: number;
  counterPct: number;
  panX: number;
  pathTotalLength: number;
  pathDashOffset: number;
  sketchDrawFraction: number;
  caliperDrawFraction: number;
  loomDrawFraction: number;
  crateDrawFraction: number;
  sunBeamScale: number;
  compassDeg: number;
}

/**
 * Pure continuous-scrub interpolator for the 0 -> 100 panoramic SVG doodle journey.
 * Avoids discrete stage swaps by interpolating every stroke and pan coordinate from p in [0..1].
 */
export function computeContinuousDoodleScroll(
  progress01: number,
  panMaxPx = 1200,
  pathTotalLength = 2400
): ContinuousDoodleScrollState {
  const p = clamp01(progress01);
  const seg = (start: number, end: number) => clamp01((p - start) / Math.max(0.001, end - start));

  return {
    progress: p,
    counterPct: Math.round(p * 100),
    panX: Math.round(p * panMaxPx * 100) / 100,
    pathTotalLength,
    pathDashOffset: Math.round((1 - p) * pathTotalLength * 100) / 100,
    sketchDrawFraction: seg(0, 0.28),
    caliperDrawFraction: seg(0.16, 0.48),
    loomDrawFraction: seg(0.36, 0.68),
    crateDrawFraction: seg(0.58, 0.88),
    sunBeamScale: seg(0.76, 1),
    compassDeg: Math.round(p * 360 * 10) / 10,
  };
}

/**
 * Maps scroll progress 0..1 symmetrically around center to [-maxShiftPx, +maxShiftPx].
 */
export function computeKineticBandOffset(
  progress01: number,
  maxShiftPx = 160
): number {
  const p = clamp01(progress01);
  return Math.round((p - 0.5) * 2 * maxShiftPx * 100) / 100;
}

export const PHONE_MEDIA_QUERY =
  '(max-width: 767px), (max-height: 500px) and (pointer: coarse)';

export const COMPACT_STAGE_MEDIA_QUERY =
  '(max-width: 1023px), (max-height: 619px)';

export const SHORT_STAGE_MEDIA_QUERY = '(max-height: 539px)';

export const PORTRAIT_PHONE_MEDIA_QUERY =
  '(max-width: 767px) and (orientation: portrait)';

export const PORTRAIT_VIEWPORT_MEDIA_QUERY = '(orientation: portrait)';

export function isPhoneViewport(viewport: {
  width: number;
  height: number;
  coarsePointer?: boolean;
}): boolean {
  if (!Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)) return false;
  if (viewport.width < 768) return true;
  return Boolean(viewport.coarsePointer && viewport.height <= 500);
}

/**
 * Sticky scroll-driven stages run cleanly across desktop, tablet, and portrait phones (>= 540px tall).
 * Only ultra-short viewports (e.g. coarse-pointer landscape phones) fall back to static compact blocks.
 */
export function shouldUseStickyStages(viewportHeight: number): boolean {
  return Number.isFinite(viewportHeight) && viewportHeight >= 540;
}

/**
 * Shifts CSS object-position on portrait viewports so wide 16:9 architectural room shots
 * keep the primary furniture grouping framed instead of cropping onto empty wall/corridor space.
 */
export function getPortraitHeroFocalPosition(slug: string): string {
  switch (slug) {
    case 'living':
      return '7% 76%';
    case 'foyers':
      return '22% 70%';
    case 'wfh':
      return '42% 64%';
    case 'outdoor':
      return '46% 64%';
    case 'bedroom':
      return '50% 60%';
    default:
      return '50% 60%';
  }
}

export function selectHeroRooms<T>(rooms: T[], isPhone: boolean): T[] {
  if (!isPhone) return rooms;
  return rooms.slice(0, 1);
}

export interface StickyStageTrackGeometry {
  top: number;
  bottom: number;
  scrollable: number;
  stops: number[];
}

export interface StageSettleInput {
  scrollY: number;
  heroTopY: number;
  heroBottomY: number;
  heroScrollable: number;
  heroRoomCount: number;
  heroStops: number[];
  tracks: StickyStageTrackGeometry[];
  singleStops: number[];
  allStops: number[];
  firstPostStop: number;
  footerStartY: number;
  viewportHeight: number;
  isDesktop: boolean;
}

/**
 * Computes a settle target Y when scroll inertia comes to rest on mobile/tablet or desktop,
 * ensuring Hero (Unfurnished <-> Furnished) and every multi-stage scroll track (Craft Proof,
 * Brand Story, Process Journey) never stall mid-transition, while keeping long stacked card
 * sections free-scrolling and the Footer completely snap-free.
 */
export function computeStageSettleTarget(input: StageSettleInput): number | null {
  const {
    scrollY,
    heroTopY,
    heroBottomY,
    heroScrollable,
    heroRoomCount,
    heroStops,
    tracks,
    singleStops,
    allStops,
    firstPostStop,
    footerStartY,
    viewportHeight,
    isDesktop,
  } = input;

  const y = scrollY;
  const vh = Math.max(1, viewportHeight);

  // 1. Inside Hero (desktop & portrait mobile): settle cleanly to Unfurnished (0%) or Furnished (100%)
  if (heroStops.length > 0 && heroScrollable > 20 && y < firstPostStop - 24) {
    if (y > heroTopY + heroScrollable + 20 && y >= heroBottomY - vh * 0.45) {
      const distToFurnished = Math.abs(y - heroStops[heroStops.length - 1]);
      const distToCat = Math.abs(y - firstPostStop);
      const target = distToCat <= distToFurnished ? firstPostStop : heroStops[heroStops.length - 1];
      return Math.abs(target - y) > 12 ? target : null;
    }

    const p = Math.max(0, Math.min(1, (y - heroTopY) / heroScrollable));
    const wipeState = computeRoomWipeState(p, heroRoomCount);
    const onHoldPlateau =
      (wipeState.wipeProgress <= 0.02 || wipeState.wipeProgress >= 0.98) &&
      wipeState.roomTransitionProgress <= 0.02;
    if (onHoldPlateau) return null;

    let nearestHero = heroStops[0];
    let minDist = Math.abs(y - nearestHero);
    for (const s of heroStops) {
      const d = Math.abs(y - s);
      if (d < minDist) {
        minDist = d;
        nearestHero = s;
      }
    }
    return minDist > 16 ? nearestHero : null;
  }

  if (!shouldUseStickyStages(vh)) return null;
  if (allStops.length === 0) return null;
  const lastStop = allStops[allStops.length - 1];
  if (y >= lastStop + 48 || y >= footerStartY - 80) return null;

  // 2. Desktop full-stop settle
  if (isDesktop) {
    let nearest = allStops[0];
    let minDist = Math.abs(y - nearest);
    for (const s of allStops) {
      const d = Math.abs(y - s);
      if (d < minDist) {
        minDist = d;
        nearest = s;
      }
    }
    return minDist > 42 && minDist < vh * 0.45 ? nearest : null;
  }

  // 3. Mobile / tablet inside a multi-stage sticky track: always lock to the nearest stage
  for (const track of tracks) {
    if (track.stops.length < 2 || track.scrollable <= 20) continue;
    if (y >= track.top - 28 && y <= track.top + track.scrollable + 28) {
      let nearest = track.stops[0];
      let minDist = Math.abs(y - nearest);
      for (const s of track.stops) {
        const d = Math.abs(y - s);
        if (d < minDist) {
          minDist = d;
          nearest = s;
        }
      }
      return minDist > 16 ? nearest : null;
    }
  }

  // 4. Mobile / tablet near a single-stop boundary (lets tall product cards scroll freely inside)
  for (const s of singleStops) {
    const dist = Math.abs(y - s);
    if (dist > 16 && dist <= 96) {
      return s;
    }
  }

  return null;
}
