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
