# Session Handover: D'furn D2C Factory Aperture Loader

**Date:** 2026-12-15
**Status:** Planning complete · Ready for native implementation (`superpowers:executing-plans`)
**Primary Plan:** [docs/superpowers/plans/2026-12-15-dfurn-factory-aperture-loader.md](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/docs/superpowers/plans/2026-12-15-dfurn-factory-aperture-loader.md)
**Master ERP Rules:** [HANDOVER_CONTEXT.md](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/HANDOVER_CONTEXT.md)

---

## 1. Quick Resume Prompt (For Next Account / Session)

> Read `docs/superpowers/handover-2026-12-15-factory-aperture-loader.md` and `docs/superpowers/plans/2026-12-15-dfurn-factory-aperture-loader.md`, then execute the plan natively task-by-task using `superpowers:executing-plans`.

---

## 2. What Was Decided With the User

1. **Selected Concept:** **The "Raw Material -> Living Space" Aperture Reveal** for first-time visitors opening the D2C storefront (`/showcase`).
2. **Source Video:** D'furn India Kheda factory intro video (`https://youtu.be/umYP_lMTPYA?si=Dc0zxxGX5v065nkj`, ~5 min overview of the 350,000+ sq. ft. Kheda, Gujarat campus: CNC metal shearing/bending/punching, wood milling/joinery, powder coating & assembly).
3. **Execution Choice:** **Native** execution (one continuous session implements Tasks 1 to 5, followed by verification and final branch review). Stopped before implementation because the previous account had 13% quota remaining.

---

## 3. Video Usage Map Across the D2C Site

1. **Asset Strategy (No YouTube `<iframe>`):**
   - Extract **three 0.8s to 1.0s high-contrast beats** (`01 Raw Steel`, `02 Precision Joinery`, `03 Living Finish`) into a single local, muted, fast-start clip:
     - `public/showcase/factory-montage.mp4` (`960x540`, `24fps`, `-an`, `libx264`, `-crf 26`, `-movflags +faststart`, target `<= 450 KB`)
     - `public/showcase/factory-montage.webm` (optional VP9 fallback)
     - `public/showcase/factory-poster.jpg` (frame 1 still so the aperture is never blank)
   - Keep raw downloaded YouTube source inside `scratch/` (never commit raw source).
2. **Primary Placement (`FactoryApertureLoader.tsx` on `/showcase`):**
   - Centered `w-[min(86vw,520px)] aspect-video rounded-2xl` aperture on `#1D1B18` Deep Graphite (`z-50`), flanked by `/logo.png`, `#FF7700` live dot + `KHEDA CAMPUS · 350,000 SQ. FT.`, synced beat labels, `00% -> 100%` tabular counter, and `Skip Intro` (`min-h-[44px]`, `Escape` key).
   - Plays `1.5s` min (cached) to `2.8s` hard ceiling, then expands smoothly (`650ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) via compositor-only `transform` / `clip-path` + `opacity` fade directly into [HeroSection.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/components/showcase/HeroSection.tsx) (`hero-showcase.jpg`).
3. **Secondary Placement (`RigidityMacroSection.tsx` `#sec-rigidity`):**
   - Reuse the already-cached `/showcase/factory-montage.mp4` (zero extra network fetch) in a compact `"Kheda Campus · 350,000 sq. ft."` preview card with a keyboard-accessible Play/Pause button.
   - Mobile `390x844` guardrail: stack cleanly without covering any of the 3 rigidity hotspot pins.
4. **Replay Trigger (`FloatingFooterSection.tsx` `#sec-footer`):**
   - Add `"Replay Factory Intro"` (`EN`) / `"फ़ैक्टरी इंट्रो फिर देखें"` (`HI`) button alongside `"Replay Video Slide-Up Transition"`, wired to `replayIntro()` in `ShowcaseContext` + smooth scroll to top.
5. **Protected / Untouched Areas:**
   - Do **not** alter `HeroSection.tsx`'s 3-thumbnail environment switcher (`tests/showcase-landing.test.js` explicitly tests `HERO_ENVIRONMENTS` and 3-thumb behavior).
   - Do **not** weaken `src/middleware.ts` or touch ERP routes (`/`, `/login`, `/api/*`).

---

## 4. Environment & Codebase Findings

- **OS / Shell:** Windows, PowerShell 5.1 (`;` separator, no `&&`).
- **Video CLI Tools (Verified Missing at Handover):**
  - `ffmpeg`: **missing**
  - `yt-dlp`: **missing**
  - Task 1 needs `winget install yt-dlp.yt-dlp Gyan.FFmpeg` (or equivalent local binary install + refreshed PATH) before running `scripts/prepare-factory-clips.ps1`.
  - After downloading `umYP_lMTPYA` to `scratch/`, extract candidate frame thumbnails every ~10s with `ffmpeg` and inspect with `read_file` to pick real CNC sparks, wood routing, and powder-coat timestamps (avoid talking heads/text slides).
- **Working Tree State (`git status --short`):**
  - Untracked: `docs/superpowers/plans/2026-12-14-dfurn-public-showcase-landing.md`
  - Untracked: `docs/superpowers/plans/2026-12-15-dfurn-factory-aperture-loader.md`
  - No source files modified yet; clean baseline.
- **Key Existing Files & Details Observed:**
  - [src/app/showcase/layout.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/app/showcase/layout.tsx): Wraps `/showcase` routes in `<ShowcaseProvider>`. Add synchronous pre-paint `<script>` setting `document.documentElement.dataset.dfurnIntro = 'skip'` when `sessionStorage.getItem('dfurn_showcase_intro_seen') === '1'` or `prefers-reduced-motion: reduce`.
  - [src/app/globals.css](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/app/globals.css): Add `[data-dfurn-intro="skip"] [data-factory-loader] { display: none; }` to eliminate any 1-frame pre-hydration flash on return visits or `/showcase/products`.
  - [src/components/showcase/ShowcaseContext.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/components/showcase/ShowcaseContext.tsx): Add `INTRO_STORAGE_KEY = 'dfurn_showcase_intro_seen'`, `introState: 'active' | 'revealing' | 'done'`, `startIntroReveal()`, `completeIntro()`, `skipIntro()`, `replayIntro()`.
  - [src/components/showcase/CustomCursor.tsx](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/src/components/showcase/CustomCursor.tsx): Uses `z-[9998]` (ripple) and `z-[9999]` (orange arrow). Keep `FactoryApertureLoader` at `z-50` so the custom cursor stays visible above the loader.
  - [next.config.ts](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/next.config.ts): Has `cacheComponents: true` and `partialPrefetching: true`. Do **not** use `export const dynamic = 'force-dynamic'`.
  - [tests/e2e/showcase.spec.ts](file:///c:/Users/DELL/Documents/antigravity/optimistic-carson/tests/e2e/showcase.spec.ts): Opens `/showcase` in fresh browser contexts and immediately interacts with swatches/buttons. During `'revealing'` (`650ms`), set `pointer-events-none` on the loader root, ensure `2800ms` max ceiling, and add explicit E2E coverage for first-visit auto-reveal, `Skip Intro`, reload persistence, `Replay Factory Intro`, and `reducedMotion: 'reduce'`.

---

## 5. Non-Negotiable Mandates & Modern Web Motion Rules

1. **Zero Em Dashes (`HANDOVER_CONTEXT.md` Rule 1):** Never use em dashes anywhere in UI labels, code comments, toasts, or chat responses. Use `-`, `:`, or middle dot `·` instead. Note: if copying strings from the plan doc, replace any `—` in comments/prose before putting them into source files.
2. **Palette & States:** Active/selected UI state is strictly Black (`#000000`); Brand Orange (`#FF7700`) is for CTAs, focus rings, progress hairline, and live dot; canvas is `#FAF8F5` / `#1D1B18`.
3. **Reduced Motion & `transitionend` Safety (`modern-web-guidance` `motion` guide):**
   - Never wait solely on `transitionend` or `animationend` when reduced motion disables animations: check `element.getAnimations().length === 0` and keep a `750ms` safety `setTimeout` fallback.
   - Respect `prefers-reduced-motion: reduce` (skip loader immediately; default `RigidityMacroSection` preview to paused).
   - Never flash content `> 3` times per second (keep each beat `>= 0.8s` to `1.0s` with smooth crossfade/cuts).
   - On `RigidityMacroSection`'s Pause/Play toggle button, when `aria-label` toggles between `"Pause factory preview"` and `"Play factory preview"`, do **not** also set `aria-pressed` (WCAG 2.2.2).
4. **Video Fallback:** If `<video>` does not reach `canplay` within `600ms` or errors, show `/showcase/factory-poster.jpg` smoothly inside the aperture so the `2800ms` ceiling always completes.

---

## 6. Verification Checklist Before Finishing

Run all checks after Task 5:
1. `node --test tests/showcase-landing.test.js`
2. `npx tsc --noEmit`
3. `npm run lint`
4. `npm run build`
5. `npx playwright test tests/e2e/showcase.spec.ts`
6. Confirm zero em dashes in modified/created source files (`rg -n "\u2014" src tests scripts`).
