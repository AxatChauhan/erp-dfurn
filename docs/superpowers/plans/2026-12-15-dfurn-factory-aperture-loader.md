# D'furn D2C "Raw Material → Living Space" Factory Aperture Loader Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a first-visit `"Raw Material → Living Space"` Aperture Reveal loading screen on `/showcase` powered by 3 compressed micro-clips extracted from D'furn's Kheda factory YouTube video (`umYP_lMTPYA`), and reuse the cached montage cleanly in `RigidityMacroSection` and `FloatingFooterSection`.

**Architecture:** Extract three 1-second factory beats from `https://youtu.be/umYP_lMTPYA?si=Dc0zxxGX5v065nkj` locally via `yt-dlp` + `ffmpeg` into a single muted, fast-start MP4 (`public/showcase/factory-montage.mp4`, ≤ 450 KB) plus a frame-0 poster (`public/showcase/factory-poster.jpg`). Gate first-visit playback with a synchronous `sessionStorage` + `prefers-reduced-motion` pre-paint check in `src/app/showcase/layout.tsx` (`data-dfurn-intro="skip"`) so returning visits and sub-routes have 0ms flash, animate the aperture expansion on the compositor (`transform` / `clip-path` / `opacity`) directly into `HeroSection`, and reuse the already-cached clip in `RigidityMacroSection` (with a WCAG-compliant pause toggle) and `FloatingFooterSection` (`Replay Factory Intro`).

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind CSS v4, Lucide React, `yt-dlp` + `ffmpeg` (offline build-time clip preparation only), Node.js `node:test`, Playwright E2E (`@playwright/test`).

**Video Placement & Usage Map:**
1. **Primary — First-Open Aperture Reveal (`/showcase`):** `FactoryApertureLoader.tsx` plays the 3-beat montage (`01 Raw Steel` → `02 Joinery & Craft` → `03 Living Finish`) inside a centered `16:9` rounded aperture on `#1D1B18` Deep Graphite, then expands smoothly (`650ms`) into [HeroSection.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/components/showcase/HeroSection.tsx) (`hero-showcase.jpg`).
2. **Secondary — Engineering Proof Loop (`#sec-rigidity`):** [RigidityMacroSection.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/components/showcase/RigidityMacroSection.tsx) embeds a compact `"Inside Kheda Campus • 350,000 sq. ft."` muted video preview card (reusing the cached `/showcase/factory-montage.mp4` with zero extra network fetch) plus a Play/Pause button.
3. **Replay Trigger (`#sec-footer`):** [FloatingFooterSection.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/components/showcase/FloatingFooterSection.tsx) adds a `"Replay Factory Intro"` pill (`EN | HI`) that scrolls to top and replays the Aperture Reveal on demand.
4. **Excluded:** Do **not** embed a live YouTube `<iframe>` on `/showcase` load (stalls LCP, shows YouTube chrome/suggested videos, fails autoplay inside clipped frames) and do **not** alter `HeroSection`'s 3-thumbnail environment switcher (locked by existing tests).

## Global Constraints

- **Locked Brand Palette:** `#1D1B18` Deep Graphite backdrop, `#FAF8F5` Warm Moonshell typography/surfaces, `#FF7700` Brand Orange accents/progress bar, `#000000` Active Black buttons, `#FFFFFF` Clean White text/cards.
- **Route Isolation & SSR Preservation:** Never block SSR HTML for `/showcase` (`HeroSection` `<Image preload>` stays mounted behind the loader so SEO and cached loads remain instant). ERP routes (`/`, `/login`, `/api/*`) stay untouched.
- **Duration & Performance Budget:** `factory-montage.mp4` ≤ 450 KB (`960×540`, `-an` muted, `24fps`, `+faststart`); loader min display `1500ms` (when cached), hard ceiling `2800ms` before expanding (`650ms` transition); never wait solely on `transitionend` when `getAnimations()` is empty.
- **Accessibility & Motion:** Honor `prefers-reduced-motion: reduce` (skip loader immediately); provide `Skip Intro` button (`min-h-[44px]`) and `Escape` key dismissal; keep `CustomCursor` (`z-[9999]`) above the loader (`z-50`); zero cuts faster than 1s (WCAG 2.3.1); Play/Pause button on persistent loop in `RigidityMacroSection` omits `aria-pressed` when its accessible label toggles between `"Pause factory preview"` and `"Play factory preview"` (WCAG 2.2.2).

## Review Focus

- **Returning visits & `/showcase/products` navigation:** Refreshing `/showcase` within a session or navigating back from `/showcase/products` must not replay the loader or cause a 1-frame flash before React hydration.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Must bypass the loader cleanly and never hang waiting for CSS `transitionend` when transitions are disabled.
- **Slow network / video stall or decode error:** If `<video>` does not reach `canplay` within `600ms` or errors, display `/showcase/factory-poster.jpg` cleanly inside the aperture and still complete expansion by `2800ms`.
- **Mobile `390×844` & Desktop `CustomCursor`:** Aperture scales responsively (`w-[min(86vw,520px)]`), `Skip Intro` stays comfortably above safe-area insets without clipping, and desktop `CustomCursor` remains visible on top.
- **Existing E2E selector compatibility:** `tests/e2e/showcase.spec.ts` opens `/showcase` on a fresh browser context and clicks hero/product controls; `Skip Intro` / `2800ms` ceiling + updated E2E assertions must ensure zero flaky pointer-interception failures.

---

### Task 1: Factory Video Clip Extraction Pipeline & `showcaseData.ts` Beats

**Files:**
- Create: `scripts/prepare-factory-clips.ps1`
- Create: `public/showcase/factory-montage.mp4`
- Create: `public/showcase/factory-montage.webm` (optional fallback; generated by same script)
- Create: `public/showcase/factory-poster.jpg`
- Modify: `src/components/showcase/showcaseData.ts`
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Produces in `src/components/showcase/showcaseData.ts`:
  - `export interface FactoryBeat { id: string; step: string; label: string; startSec: number; endSec: number; }`
  - `export const FACTORY_VIDEO_SRC = '/showcase/factory-montage.mp4';`
  - `export const FACTORY_VIDEO_WEBM_SRC = '/showcase/factory-montage.webm';`
  - `export const FACTORY_POSTER_SRC = '/showcase/factory-poster.jpg';`
  - `export const FACTORY_VIDEO_BEATS: FactoryBeat[]` (3 beats spanning `0–1.0s`, `1.0–2.0s`, `2.0–2.8s`)

- [ ] **Step 1: Add failing asset & metadata assertions to `tests/showcase-landing.test.js`**

Add a test asserting `public/showcase/factory-montage.mp4` (non-empty, `<= 500 * 1024` bytes) and `public/showcase/factory-poster.jpg` exist on disk, and `showcaseData.ts` exports `FACTORY_VIDEO_SRC`, `FACTORY_POSTER_SRC`, and `FACTORY_VIDEO_BEATS` with 3 sequential beats.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL with missing `public/showcase/factory-montage.mp4` and missing `FACTORY_VIDEO_BEATS`.

- [ ] **Step 3: Create `scripts/prepare-factory-clips.ps1` and generate local clips from `umYP_lMTPYA`**

Install prerequisites if missing (`winget install yt-dlp.yt-dlp Gyan.FFmpeg`) and write `scripts/prepare-factory-clips.ps1` accepting `-SourceUrl "https://youtu.be/umYP_lMTPYA?si=Dc0zxxGX5v065nkj"` plus three configurable timestamp ranges (`-Beat1Start`, `-Beat2Start`, `-Beat3Start`, defaulting to CNC metal shearing/bending, wood routing/joinery, and powder-coating/assembly segments after visually inspecting the 5-min video in `scratch/`). The script downloads to `scratch/dfurn-factory-source.mp4` (never committed), trims 1.0s + 1.0s + 0.8s segments, normalizes to `960x540` `24fps` muted (`-an`), concatenates into `public/showcase/factory-montage.mp4` (`libx264`, `-crf 26`, `-movflags +faststart`) and `public/showcase/factory-montage.webm` (`libvpx-vp9`), and extracts frame 1 as `public/showcase/factory-poster.jpg` (`-q:v 3`). Run the script and verify `factory-montage.mp4` is `<= 450 KB`.

- [ ] **Step 4: Export `FACTORY_VIDEO_SRC`, `FACTORY_VIDEO_WEBM_SRC`, `FACTORY_POSTER_SRC`, and `FACTORY_VIDEO_BEATS` in `src/components/showcase/showcaseData.ts`**

Define `FactoryBeat` and the 3 beats (`01 RAW STEEL`, `02 PRECISION JOINERY`, `03 LIVING FINISH`) matching the stitched `2.8s` montage.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/showcase-landing.test.js`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add scripts/prepare-factory-clips.ps1 public/showcase/factory-montage.mp4 public/showcase/factory-montage.webm public/showcase/factory-poster.jpg src/components/showcase/showcaseData.ts tests/showcase-landing.test.js
git commit -m "feat(showcase): extract compressed Kheda factory montage clips and metadata"
```

---

### Task 2: Zero-Flash Session Gate & `ShowcaseContext` Intro State

**Files:**
- Modify: `src/app/showcase/layout.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/components/showcase/ShowcaseContext.tsx`
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Produces in `src/components/showcase/ShowcaseContext.tsx`:
  - `export const INTRO_STORAGE_KEY = 'dfurn_showcase_intro_seen';`
  - Added to `ShowcaseContextValue`:
    - `introState: 'active' | 'revealing' | 'done'`
    - `startIntroReveal: () => void`
    - `completeIntro: () => void`
    - `skipIntro: () => void`
    - `replayIntro: () => void`

- [ ] **Step 1: Add failing test for synchronous intro gate & context methods in `tests/showcase-landing.test.js`**

Assert `src/app/showcase/layout.tsx` injects the pre-paint `sessionStorage` + `prefers-reduced-motion` check setting `dataset.dfurnIntro = 'skip'`, `src/app/globals.css` hides `[data-factory-loader]` when `[data-dfurn-intro="skip"]`, and `ShowcaseContext.tsx` exports `INTRO_STORAGE_KEY` and provides `introState`, `skipIntro`, and `replayIntro`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL on missing `dfurnIntro` / `INTRO_STORAGE_KEY`.

- [ ] **Step 3: Add synchronous pre-paint script in `src/app/showcase/layout.tsx` and CSS rule in `src/app/globals.css`**

In `ShowcaseLayout`, include a small inline `<script>` before `{children}` (using `suppressHydrationWarning` on `html` if needed, setting `document.documentElement.dataset.dfurnIntro` only) that reads `sessionStorage.getItem('dfurn_showcase_intro_seen') === '1'` or `matchMedia('(prefers-reduced-motion: reduce)').matches` and sets `document.documentElement.dataset.dfurnIntro = 'skip'`. Add `[data-dfurn-intro="skip"] [data-factory-loader] { display: none; }` in `src/app/globals.css`.

- [ ] **Step 4: Extend `ShowcaseContext` with `introState`, `startIntroReveal`, `completeIntro`, `skipIntro`, and `replayIntro`**

- Initialize `introState` synchronously on client mount via `useEffect` (reading `INTRO_STORAGE_KEY` and `prefers-reduced-motion`; if skipped, set `'done'`, otherwise keep `'active'`).
- `startIntroReveal()` transitions `'active'` → `'revealing'`.
- `completeIntro()` writes `sessionStorage.setItem(INTRO_STORAGE_KEY, '1')`, sets `document.documentElement.dataset.dfurnIntro = 'skip'`, and transitions to `'done'`.
- `skipIntro()` writes `INTRO_STORAGE_KEY` and immediately transitions `'active' | 'revealing'` → `'done'`.
- `replayIntro()` clears `document.documentElement.dataset.dfurnIntro` (deletes attribute), sets `introState` back to `'active'`, and scrolls smoothly to top (`window.scrollTo({ top: 0, behavior: 'smooth' })`).

- [ ] **Step 5: Run test and typecheck to verify they pass**

Run: `node --test tests/showcase-landing.test.js; npx tsc --noEmit`
Expected: PASS with 0 TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add src/app/showcase/layout.tsx src/app/globals.css src/components/showcase/ShowcaseContext.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): add zero-flash sessionStorage gate and intro state in ShowcaseContext"
```

---

### Task 3: Build `FactoryApertureLoader` ("Raw Material → Living Space" Aperture Reveal)

**Files:**
- Create: `src/components/showcase/FactoryApertureLoader.tsx`
- Modify: `src/components/showcase/ShowcaseClient.tsx`
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Consumes: `useShowcase()` (`introState`, `startIntroReveal`, `completeIntro`, `skipIntro`), `FACTORY_VIDEO_SRC`, `FACTORY_VIDEO_WEBM_SRC`, `FACTORY_POSTER_SRC`, `FACTORY_VIDEO_BEATS`
- Produces: `export function FactoryApertureLoader(): React.JSX.Element | null`

- [ ] **Step 1: Add failing structural & accessibility tests for `FactoryApertureLoader` in `tests/showcase-landing.test.js`**

Assert `FactoryApertureLoader.tsx` exists, renders `data-factory-loader`, `data-testid="factory-aperture-loader"`, muted `playsInline` `autoPlay` `<video>` with `poster={FACTORY_POSTER_SRC}`, `Skip Intro` button, `Escape` key handler calling `skipIntro()`, `prefers-reduced-motion` guard, `getAnimations()` check before waiting on `transitionend`, `pointer-events-none` during `'revealing'`, and is mounted inside `ShowcaseClient.tsx`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL with missing `FactoryApertureLoader.tsx`.

- [ ] **Step 3: Implement `FactoryApertureLoader` in `src/components/showcase/FactoryApertureLoader.tsx`**

Implement the 3-stage choreography on `#1D1B18` (`z-50` so `CustomCursor` at `z-[9999]` stays above):
- **Active (`0–2200ms`, max ceiling `2800ms`):** Centered `w-[min(86vw,520px)] aspect-video rounded-2xl overflow-hidden border border-white/15 shadow-2xl` container playing `factory-montage.mp4` (`.webm` source first, `.mp4` second) over `factory-poster.jpg`. Top bar shows `/logo.png` (inverted/white pill or crisp wordmark) + `#FF7700` live dot + `KHEDA CAMPUS • 350,000 SQ. FT.`. Below the aperture: synced beat badge from `FACTORY_VIDEO_BEATS` + `tabular-nums` percentage (`00%`–`100%`) + `#FF7700` hairline bar. Bottom-right: `Skip Intro` button (`min-h-[44px] px-4 rounded-full`).
- **Stall / Error Resilience:** If `<video>` errors or does not fire `canplay` within `600ms`, fade the poster image cleanly in place and continue the timer so the loader always triggers `startIntroReveal()` by `2800ms` at latest.
- **Revealing (`650ms`, `cubic-bezier(0.22, 1, 0.36, 1)`):** Apply `pointer-events-none` on the root backdrop immediately so clicks pass through to `HeroSection`, expand the aperture smoothly via GPU-composited `transform: scale(...)` (computed from viewport vs frame bounds, or `clip-path: inset(0 round 0px)`) while fading the `#1D1B18` backdrop opacity `1 → 0`. Listen for `transitionend` on the aperture node, **and** immediately call `completeIntro()` if `node.getAnimations().length === 0` or a `750ms` safety timeout fires.
- **Done:** Returns `null`.

- [ ] **Step 4: Mount `<FactoryApertureLoader />` in `src/components/showcase/ShowcaseClient.tsx`**

Render `<FactoryApertureLoader />` as the first child inside the root container of `ShowcaseClient` so `HeroSection` renders beneath it in SSR/DOM with zero layout shift.

- [ ] **Step 5: Run unit test and typecheck**

Run: `node --test tests/showcase-landing.test.js; npx tsc --noEmit`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/showcase/FactoryApertureLoader.tsx src/components/showcase/ShowcaseClient.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): implement Raw Material to Living Space aperture loader"
```

---

### Task 4: Reuse Cached Factory Video in `RigidityMacroSection` & `FloatingFooterSection`

**Files:**
- Modify: `src/components/showcase/RigidityMacroSection.tsx`
- Modify: `src/components/showcase/FloatingFooterSection.tsx`
- Modify: `src/components/showcase/showcaseData.ts` (`EN_HI_COPY`)
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Consumes: `FACTORY_VIDEO_SRC`, `FACTORY_POSTER_SRC`, `useShowcase().replayIntro`
- Modifies `EN_HI_COPY.EN` & `EN_HI_COPY.HI` to add `replayIntro: string` (`'Replay Factory Intro'` / `'फ़ैक्टरी इंट्रो फिर देखें'`)

- [ ] **Step 1: Add failing tests for factory preview loop & footer replay intro in `tests/showcase-landing.test.js`**

Assert `RigidityMacroSection.tsx` renders the cached `/showcase/factory-montage.mp4` preview (`muted`, `playsInline`, `loop`) with a keyboard-accessible Pause/Play toggle whose button omits `aria-pressed` (WCAG 2.2.2), and `FloatingFooterSection.tsx` wires `replayIntro` using `copy.replayIntro`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL on missing factory preview / `replayIntro` copy.

- [ ] **Step 3: Add "Inside Kheda Campus" micro-video card to `RigidityMacroSection.tsx`**

Place a compact glass card in the bottom-right corner on desktop (and neatly stacked above/beside the detail card on mobile without covering any hotspot pin) showing `factory-montage.mp4` (`muted`, `playsInline`, `loop`, `poster={FACTORY_POSTER_SRC}`, auto-paused when `prefers-reduced-motion: reduce`), labeled `"Kheda Campus • 350,000 sq. ft."`, with a Pause/Play button (`aria-label={isPaused ? 'Play factory preview' : 'Pause factory preview'}` — no `aria-pressed`).

- [ ] **Step 4: Add `replayIntro` copy to `EN_HI_COPY` and button to `FloatingFooterSection.tsx`**

Add `replayIntro` in `showcaseData.ts` (`EN` & `HI`) and render a `"Replay Factory Intro"` pill button next to `"Replay Video Slide-Up Transition"` in `FloatingFooterSection.tsx` calling `replayIntro()`.

- [ ] **Step 5: Run unit test, typecheck, and lint**

Run: `node --test tests/showcase-landing.test.js; npx tsc --noEmit; npm run lint`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/showcase/RigidityMacroSection.tsx src/components/showcase/FloatingFooterSection.tsx src/components/showcase/showcaseData.ts tests/showcase-landing.test.js
git commit -m "feat(showcase): reuse factory montage in RigidityMacroSection and add Replay Intro"
```

---

### Task 5: End-to-End Playwright Verification & Responsive Visual Check

**Files:**
- Modify: `tests/e2e/showcase.spec.ts`

- [ ] **Step 1: Add Aperture Loader E2E scenarios to `tests/e2e/showcase.spec.ts`**

Cover:
1. First visit on `/showcase`: `data-testid="factory-aperture-loader"` appears, clicking `Skip Intro` (or `Escape`) dismisses it and persists `sessionStorage['dfurn_showcase_intro_seen'] === '1'`.
2. Reloading `/showcase`: loader stays absent (`toHaveCount(0)`).
3. Auto-reveal flow (fresh context without clicking Skip): loader completes and disappears within `4000ms`, leaving `HeroSection` and swatch buttons interactive.
4. Clicking `Replay Factory Intro` in `#sec-footer` brings the Aperture Loader back cleanly.
5. `reducedMotion: 'reduce'` (`390×844` mobile test): loader never blocks rendering (`toHaveCount(0)`), and `RigidityMacroSection` hotspots remain unobstructed.

- [ ] **Step 2: Run full verification suite**

Run:
1. `node --test tests/showcase-landing.test.js`
2. `npx tsc --noEmit`
3. `npm run build`
4. `npx playwright test tests/e2e/showcase.spec.ts`

Expected: All unit tests, production build, and Playwright specs (`desktop` + `390×844` reduced-motion) PASS cleanly.

- [ ] **Step 3: Capture visual verification screenshots (optional quick check in `scratch/`) and commit**

```bash
git add tests/e2e/showcase.spec.ts
git commit -m "test(e2e): verify FactoryApertureLoader first-visit, skip, replay, and reduced-motion flows"
```

---

### Self-Review Checklist
- **Spec coverage:** Covers video extraction from `umYP_lMTPYA` (Task 1), where the video is used across the D2C site (primary loader in Task 3 + engineering loop & footer replay in Task 4), zero-flash session gating (Task 2), and full E2E verification (Task 5).
- **Placeholder scan:** All filenames, exported symbols, CSS data attributes, storage keys, budgets, and verification commands are explicit.
- **Type consistency:** `FactoryBeat`, `FACTORY_VIDEO_SRC`, `FACTORY_VIDEO_WEBM_SRC`, `FACTORY_POSTER_SRC`, `FACTORY_VIDEO_BEATS`, `INTRO_STORAGE_KEY`, `introState`, `startIntroReveal`, `completeIntro`, `skipIntro`, and `replayIntro` match identically across Tasks 1–5.
- **Review Focus coverage:** Returning visit flash (Task 2 + Task 5), `prefers-reduced-motion` + `getAnimations()` guard (Task 2, Task 3, Task 5), stall/poster fallback (Task 3), mobile `390×844` + `CustomCursor` layering (Task 3, Task 4, Task 5), and E2E selector safety (Task 5).
