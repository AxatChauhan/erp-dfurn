# D'furn D2C Full-Screen Factory Preloader & FLIP Logo Transition Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the boxed `16:9` aperture card in `FactoryApertureLoader.tsx` with a true edge-to-edge full-screen factory video preloader featuring a centered `d'furn` (`#FF7700`) logo mask reveal, an Awwwards-style `clip-path` curtain wipe, and a smooth FLIP logo transition that docks the centered logo directly into `ShowcaseNavbar`.

**Architecture:** Reuse the already-extracted local Kheda factory clips (`public/showcase/factory-montage.mp4`, `.webm`, `factory-poster.jpg`) full-bleed (`fixed inset-0 w-full h-full object-cover`) with a warm architectural dark scrim (`#1D1B18`) and zero video-player borders or progress-bar chrome. Add `data-testid="showcase-navbar-logo"` on the `ShowcaseNavbar` logo image and coordinate opacity during `'active' | 'revealing'` so `FactoryApertureLoader` measures its exact `getBoundingClientRect()` at reveal time and glides the centered `d'furn` logo (`transform: translate3d(...) scale(...)`) pixel-for-pixel into the navbar pill as the full-screen video curtains upward (`clip-path: inset(0 0 100% 0)`).

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind CSS v4, native DOM `getBoundingClientRect()` FLIP + CSS `clip-path` (`cubic-bezier(0.76, 0, 0.24, 1)`), Node.js `node:test`, Playwright E2E.

**Inspiration & Research Takeaways:**
- **Props Furniture / Textura Agency / Boutique Architectural Studios (Awwwards):** Full-bleed atmospheric factory/material video behind minimal typographic counters (`000` to `100`) instead of boxed player UI; warm dark carbon/graphite scrim lets textures and orange sparks pop.
- **Awwwards `clip-path` Curtain + FLIP Logo Dock:** Overlapping timelines (`clip-path: inset(0 0 100% 0)` upward curtain wipe paired with a FLIP `translate3d + scale` glide of the centerpiece logo into the header) using compositor-only properties (`transform`, `opacity`, `clip-path`).

## Global Constraints

- **Zero Video-Player Chrome:** No `16:9` card frame, no rounded video border, no video progress track bar, and no white pill behind `/logo.png` (render transparent `#FF7700` `public/logo.png` directly over the darkened full-screen footage).
- **Zero Em Dashes (`HANDOVER_CONTEXT.md` Rule 1):** No em dashes anywhere in source code, comments, UI copy, or test assertions.
- **Performance & Accessibility:** Keep `sessionStorage` (`dfurn_showcase_intro_seen`) pre-paint skip gate (`src/app/showcase/layout.tsx`) and `prefers-reduced-motion: reduce` instant bypass; keep `CustomCursor` (`z-[9999]`) above the preloader (`z-50`); preserve `getAnimations().length === 0` + safety timeout fallback so `transitionend` never hangs; keep `Skip Intro` (`min-h-[44px]`) and `Escape` dismissal.

## Review Focus

- **Navbar Logo Overlap & Scroll Offset during Replay:** If the user triggers `Replay Factory Intro` from the footer, `window.scrollTo` may still be animating when `'active'` starts; wait until reveal (`~2.0s` later) to measure `getBoundingClientRect()` on `[data-testid="showcase-navbar-logo"]`, and fall back to a centered scale-fade exit if the navbar logo rect has `width === 0` or is offscreen (`top < 0`).
- **Simultaneous Double-Logo Ghosting:** While `introState !== 'done'` on `/showcase`, `ShowcaseNavbar`'s logo must stay `opacity-0` (or hidden behind the opaque preloader until the FLIP glide completes) so two `d'furn` logos never overlap mid-flight; once `introState === 'done'` (or on `/showcase/products` where `FactoryApertureLoader` is not mounted), `ShowcaseNavbar`'s logo must immediately be `opacity-100`.
- **Responsive Mobile (`390x844`) vs Desktop (`1440x900`) FLIP Math:** FLIP calculation must derive uniform `scale = targetRect.width / startRect.width` and center-to-center `dx`/`dy` using `transform-origin: center center` so the logo lands cleanly at every viewport width without clipping or stretching.
- **Slow Video / Stall Resilience:** Full-screen `factory-poster.jpg` sits behind `<video>` with zero border so slow networks still get the full-screen factory backdrop and logo FLIP transition by the `2800ms` ceiling.
- **Playwright E2E Timing:** `Skip Intro`, auto-reveal, `sessionStorage` persistence, `Replay Factory Intro`, and `reducedMotion: 'reduce'` tests in `tests/e2e/showcase.spec.ts` must continue passing cleanly.

---

### Task 1: Expose Target Logo Anchor in `ShowcaseNavbar`

**Files:**
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`
- Modify: `src/components/showcase/ShowcaseContext.tsx` (if `introState` is needed for navbar logo handoff on `/showcase` only)
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Produces in `src/components/showcase/ShowcaseNavbar.tsx`:
  - `data-testid="showcase-navbar-logo"` on the brand `<Image src="/logo.png" ... />`
  - Hides underlying navbar logo (`opacity-0`) only when `pathname === '/showcase'` and `introState !== 'done'` so there is zero double-logo ghosting during FLIP flight, while `/showcase/products` and `/showcase/products/[id]` always show `opacity-100`.

- [ ] **Step 1: Add failing unit test to `tests/showcase-landing.test.js`**

Assert `ShowcaseNavbar.tsx` sets `data-testid="showcase-navbar-logo"` and coordinates logo visibility with `introState` on `/showcase`.

- [ ] **Step 2: Run `node --test tests/showcase-landing.test.js` to confirm RED**

- [ ] **Step 3: Update `src/components/showcase/ShowcaseNavbar.tsx`**

Consume `introState` from `useShowcase()`, add `data-testid="showcase-navbar-logo"` to the `<Image src="/logo.png" ... />`, and apply `pathname === '/showcase' && introState !== 'done' ? 'opacity-0' : 'opacity-100'` on the logo image.

- [ ] **Step 4: Run `node --test tests/showcase-landing.test.js` -> PASS; commit**

```bash
git add src/components/showcase/ShowcaseNavbar.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): add navbar logo FLIP target anchor and handoff opacity"
```

---

### Task 2: Redesign `FactoryApertureLoader` as Full-Screen Video Curtain + Logo Reveal & FLIP Transition

**Files:**
- Modify: `src/components/showcase/FactoryApertureLoader.tsx`
- Modify: `tests/showcase-landing.test.js`

**Interfaces:**
- Consumes: `useShowcase()` (`introState`, `startIntroReveal`, `completeIntro`, `skipIntro`), `[data-testid="showcase-navbar-logo"]`, `FACTORY_VIDEO_SRC`, `FACTORY_VIDEO_WEBM_SRC`, `FACTORY_POSTER_SRC`
- Preserves: `data-factory-loader="true"`, `data-testid="factory-aperture-loader"`, `Skip Intro`, `Escape`, `prefers-reduced-motion`, `getAnimations()` guard.

- [ ] **Step 1: Update `tests/showcase-landing.test.js` for full-screen + FLIP logo transition (RED)**

Update the `FactoryApertureLoader` test to assert:
- Full-bleed video styling (`fixed inset-0` and `object-cover` video, no boxed `aspect-video` player container or white pill behind `/logo.png`)
- `clip-path` upward curtain wipe (`clipPath` / `inset(0 0 100% 0)`)
- FLIP logo measurement (`showcase-navbar-logo`, `getBoundingClientRect`, `translate3d`)
- Minimal `000` padded counter (`padStart(3, '0')`) and `Skip Intro` + `Escape` + `getAnimations` + `pointer-events-none` + zero em dashes.

- [ ] **Step 2: Run `node --test tests/showcase-landing.test.js` to confirm RED**

- [ ] **Step 3: Rewrite `src/components/showcase/FactoryApertureLoader.tsx`**

Implement the 3-stage full-screen experience:
1. **Full-Screen Atmospheric Video Layer:**
   - Edge-to-edge `factory-poster.jpg` + `<video autoPlay muted playsInline loop preload="auto">` covering `inset-0 w-full h-full object-cover brightness-[0.68] contrast-[1.06] saturate-[0.9]`, overlaid with a warm dark vignette (`bg-gradient-to-t from-[#1D1B18]/80 via-[#1D1B18]/25 to-[#1D1B18]/55`).
   - During `'revealing'`, animate `clipPath: 'inset(0 0 100% 0)'` over `780ms` `cubic-bezier(0.76, 0, 0.24, 1)` so the factory footage curtains upward to reveal `HeroSection`.
2. **Centerpiece `d'furn` Logo Mask Reveal & FLIP Dock:**
   - Render `/logo.png` (`w-[clamp(180px,28vw,320px)] h-auto`) centered on screen with zero white box, revealing via a horizontal `clip-path` wipe (`inset(0 100% 0 0)` -> `inset(0 0% 0 0)` over `600ms`) when `'active'` starts.
   - When `'revealing'` triggers (`~2100ms` or `2800ms` hard ceiling), read `logoRef.current.getBoundingClientRect()` and `document.querySelector('[data-testid="showcase-navbar-logo"]')?.getBoundingClientRect()`, compute `dx`, `dy`, and uniform `scale = target.width / start.width`, and apply `transform: translate3d(${dx}px, ${dy}px, 0) scale(${scale})` over `780ms` `cubic-bezier(0.76, 0, 0.24, 1)` (with centered fade-out fallback if target rect is missing/offscreen).
   - Listen for `transitionend` on `logoRef.current` (plus `getAnimations().length === 0` + `880ms` safety timeout) to call `completeIntro()`.
3. **Minimal Editorial HUD (Zero Player Chrome):**
   - Bottom-left: `KHEDA CAMPUS · 350,000 SQ. FT.` + 3-digit tabular counter (`000` to `100`).
   - Bottom-right: `Skip Intro` (`min-h-[44px]`). Both fade out immediately when `'revealing'` starts (`opacity-0 transition-opacity duration-200`).

- [ ] **Step 4: Run `node --test tests/showcase-landing.test.js`, `npx tsc --noEmit`, and targeted `eslint` -> PASS; commit**

```bash
git add src/components/showcase/FactoryApertureLoader.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): upgrade loader to full-screen factory curtain and FLIP logo transition"
```

---

### Task 3: Production Build & Full Playwright E2E Verification

**Files:**
- Modify: `tests/e2e/showcase.spec.ts` (only if needed to assert navbar logo visibility after reveal/skip)

- [ ] **Step 1: Add assertion in `tests/e2e/showcase.spec.ts` that `showcase-navbar-logo` is visible (`opacity: 1`) after skip/auto-reveal and on `/showcase/products`**

- [ ] **Step 2: Run full verification suite**
  1. `node --test tests/showcase-landing.test.js`
  2. `npx tsc --noEmit`
  3. `npx eslint src/components/showcase/FactoryApertureLoader.tsx src/components/showcase/ShowcaseNavbar.tsx`
  4. `npm run build`
  5. Start local `next start` and run `PLAYWRIGHT_TEST_BASE_URL=http://127.0.0.1:3000 npx playwright test tests/e2e/showcase.spec.ts`
  6. Confirm zero em dashes (`rg -n "\u2014" src/components/showcase/FactoryApertureLoader.tsx src/components/showcase/ShowcaseNavbar.tsx`).

- [ ] **Step 3: Commit verification updates and restart local server for user preview**

```bash
git add tests/e2e/showcase.spec.ts
git commit -m "test(e2e): verify full-screen factory curtain and navbar logo FLIP handoff"
```
