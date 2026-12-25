# D'furn D2C Category Experience, Frameless Grid & Spatial Transitions Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build (1 — **FIRST**) a `Products` navbar category dropdown and 6 dedicated 3D & scroll-driven category landing pages (`/showcase/categories/[slug]`), followed by (2) removing boxed card layouts from Home, Catalog, and Category pages, (3) origin-anchored transitions from clicked buttons/links, (4) rolling numbers across every dynamic counter/price on the site, and (5) smooth crossfading product color/variant changes everywhere, all adhering strictly to the 4 reels' UX/motion/CSS rules.

**Architecture:** Start by creating the typed category metadata registry (`showcaseCategories.ts`), interactive 3D perspective + scroll-driven spatial showcase (`CategorySpatialStage.tsx`), `CategoryLandingClient.tsx`, static route `/showcase/categories/[slug]/page.tsx`, and glassmorphic navbar `Products` dropdown in `ShowcaseNavbar.tsx`. Then execute the shared frameless card, origin-transition, `<RollingNumber>`, and `<CrossfadeProductStage>` upgrades so they apply uniformly across Home, Catalog, PDPs, AND all 6 Category Landing Pages.

**Tech Stack:** Next.js 16 (App Router, `generateStaticParams`), React 19, TypeScript 5, Tailwind CSS v4, CSS 3D `perspective(1200px)` + `translateZ` + scroll-linked custom properties (`--cat-scroll`), OKLCH tokens, Lucide React, Node native test runner, Playwright.

---

## Global Constraints

- **Execution Order:** **Task 1 MUST be built first** so Tasks 2–6 apply uniformly to `/showcase`, `/showcase/products`, `/showcase/products/[id]`, AND `/showcase/categories/[slug]`.
- **No em dashes (`\u2014` / `—`)** in any user-facing UI text, tooltips, or metadata; use `·` or en dash `–`.
- **No `localStorage` inside `ShowcaseContext.tsx`**.
- **Locked active state color:** Active tabs, filter pills, and selected chips stay `#000000` / `#1c1b19`; `#FF7700` reserved for primary CTAs and brand accents; `#27AE60` for confirmed states.
- **Reel motion & CSS rules:** `250ms` crisp ease-out entries (`280ms` page transitions) starting at `scale(0.95)` (never `0`), `175ms` (~30% faster) exits, **zero bounce** on everyday UI, concentric radii (`outer - padding = inner`), `OKLCH` palettes & `in oklch` gradients, alpha borders (`rgb(28 27 25 / ...)`), matched `1.6` icon strokes, `.df-mask-x` masked strips, `100dvh`, `mix-blend-multiply`, and full `prefers-reduced-motion: reduce` bypass.
- **Preserve 1280x720 home viewport budget** (`#sec-hero`, `#sec-products`, `#sec-rigidity`, `#sec-shop-look`, `#sec-footer` each `<= 720px`) and all existing `tests/showcase-landing.test.js` & `tests/e2e/showcase.spec.ts` selectors (`Products` `<Link href="/showcase/products">` stays clickable directly!).

## Review Focus

- **Navbar `Products` link + dropdown coexistence:** Clicking the `Products` link text must still route cleanly to `/showcase/products` (for existing tests and users wanting all 95 items), while hovering/focusing the `Products` group or clicking the adjacent chevron toggle opens the category dropdown cleanly on desktop and inside the mobile drawer (`Escape` closes, `390px` mobile has zero overflow).
- **6 Category Slugs Match 100% of Inventory (`95` pieces):** `sofas` (11), `outdoor-sofas` (23), `outdoor-chairs` (29), `outdoor-tables` (23), `swings` (4), `loungers` (5) — zero uncategorized orphan pieces.
- **3D & Scroll Performance:** 3D tilt and scroll effects must use GPU-composited `transform` (`perspective`, `rotateX`, `rotateY`, `translateZ`) and throttled `rAF` CSS vars (`--cat-scroll`), never mutating layout geometry (`top`/`height`/`width`) on scroll, and flattening cleanly under `prefers-reduced-motion: reduce`.
- **Single-`<img>` Swatch Crossfade:** Outgoing swatch ghost layer uses CSS `backgroundImage` on a `<span>` so Playwright strict selectors (`img` count = 1) and Split-Plane Parallax `.df-ph` remain unbroken.
- **DOM-Clean Rolling Numbers:** `<RollingNumber>` renders departing digits via CSS `::before { content: attr(data-prev); }` so `element.textContent` always matches exact values (`"1"`, `"₹80,830"`) for screen readers and tests.

---

### Task 1 (FIRST): `Products` Navbar Dropdown & 6 Dedicated 3D/Scroll Category Landing Pages

**Files:**
- Create: `src/components/showcase/showcaseCategories.ts`
- Create: `src/components/showcase/CategorySpatialStage.tsx`
- Create: `src/components/showcase/CategoryLandingClient.tsx`
- Create: `src/app/showcase/categories/[slug]/page.tsx`
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`
- Modify: `src/components/showcase/showcaseEffects.css` (3D perspective plane & scroll-mask reveal utilities)

- [ ] **Step 1:** Create `showcaseCategories.ts` mapping all 6 `collectionCategory` buckets (`sofas`, `outdoor-sofas`, `outdoor-chairs`, `outdoor-tables`, `swings`, `loungers`) with editorial headlines, OKLCH ambient accents, hero showcase product ID, studio backdrop image, 3 craft engineering pillars, and material/warranty specs, plus `getShowcaseCategoryBySlug(slug)` and `getProductsForCategory(category)`.
- [ ] **Step 2:** Create `CategorySpatialStage.tsx` implementing a 60fps interactive 3D showcase stage (`perspective(1200px)` with multi-layer Z-depth: architectural blueprint backplane `translateZ(-40px)`, dynamic elliptical ground shadow `.df-fshad`, elevated tilting furniture cutout `translateZ(38px)` with live swatch switcher & pointer/scroll tilt, and floating `translateZ(56px)` spec pills) plus a scroll-driven 3-layer **Craft Depth Band** (tracks `--cat-scroll` via passive `rAF` to smoothly unfold 3 angled 3D engineering planes and masked headline reveals as the user scrolls).
- [ ] **Step 3:** Create `CategoryLandingClient.tsx` and `/showcase/categories/[slug]/page.tsx` (`generateStaticParams` for all 6 slugs + SEO metadata) integrating `ShowcaseNavbar`, the 3D `CategorySpatialStage`, scroll-driven engineering layers, category sort/search controls, full category product grid (`ShowcaseProductCard`), masked cross-category switcher strip, and `FloatingFooterSection`.
- [ ] **Step 4:** Upgrade `ShowcaseNavbar.tsx` to add a glassmorphic **Products Category Dropdown** (hover/focus-within + dedicated `Browse product categories` chevron button on desktop; expandable category quick-links inside `mobile-nav-drawer` on mobile) displaying all 6 categories with cutout thumbnails (`mix-blend-multiply`), piece counts, material summaries, concentric radii (`20px` -> `10px`), `250ms` enter from `scale(0.95)` / `175ms` faster exit, `Escape` support, and `Explore Full Collection (95)` link, while preserving direct click on `<Link href="/showcase/products">Products</Link>`.

---

### Task 2: Frameless (Unboxed) Product Cards & Transparent Stage

**Files:**
- Modify: `src/components/showcase/showcaseEffects.css`
- Modify: `src/components/showcase/ShowcaseProductCard.tsx`

- [ ] **Step 1:** Scope `.df-pc .df-photo` to `background: transparent` and remove `.df-pc:hover .df-photo` box background & shadow in `showcaseEffects.css` (preserving `ProductDetailClient`'s explicit `bg-[#f2f0eb]` studio stage).
- [ ] **Step 2:** Remove the outer card wrapper (`bg-[#f2f0eb]`, `border`, `rounded-[22px]`, `hover:shadow-xl`) and white boxed bottom metadata bar (`bg-white/92`, border, vertical divider) from `ShowcaseProductCard.tsx` so all furniture cutouts float directly on the stone canvas across Home, Catalog, PDP related, and Category Landing Pages with frameless typography + standalone `Add` confirmation pill.

---

### Task 3: Grid Rhythm & Unboxed Shelves Across Home, Catalog, PDP & Categories

**Files:**
- Modify: `src/components/showcase/HomeProductsSection.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/CategoryLandingClient.tsx`

- [ ] **Step 1:** Tune open-grid gaps (`gap-x-6 gap-y-8` on Home within `<= 720px` height budget; `gap-x-6 gap-y-10` on Catalog and Category Landing Pages; `gap-x-6 gap-y-8` on PDP related grid).
- [ ] **Step 2:** Soften `Recently Viewed` and cross-category strip items across Catalog, PDP, and Category pages so they sit lightly on the canvas without heavy card borders.

---

### Task 4: Origin-Anchored Transitions From Clicked Buttons, Cards & Links

**Files:**
- Modify: `src/components/showcase/showcaseEffects.css`
- Modify: `src/components/showcase/ShowcaseMicroUI.tsx`
- Modify: `src/components/showcase/ShowcaseContext.tsx`
- Modify: `src/components/showcase/CustomizeModal.tsx`
- Modify: `src/components/showcase/QuoteBagDrawer.tsx`
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`
- Modify: `src/components/showcase/HeroSection.tsx`
- Modify: `src/components/showcase/ShopTheLookSection.tsx`
- Modify: `src/components/showcase/HomeProductsSection.tsx`
- Modify: `src/components/showcase/ShowcaseClient.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/CategoryLandingClient.tsx`

- [ ] **Step 1:** Add `TriggerOrigin`, `captureTriggerOrigin(el)`, `computeClampedOriginVars(...)` (clamped `<= 64px` offset + `transform-origin`), and non-blocking `<OriginBeaconLayer>` pulse ring in `ShowcaseMicroUI.tsx` + CSS classes `.df-origin-dialog-enter/exit`, `.df-origin-drawer-enter/exit`, `.df-origin-page-enter` in `showcaseEffects.css`.
- [ ] **Step 2:** Wire `ShowcaseContext.tsx` (`openCustomize(id, triggerEl?)`, `openBag(triggerEl?)`, `handleOpenConsult(triggerEl?)`, `captureNavOrigin(triggerEl?, productId?)`, `consumeNavOrigin()`) with zero `localStorage` usage in `ShowcaseContext.tsx`.
- [ ] **Step 3:** Pass `e.currentTarget` from every button and navigation `<Link>` (including the new navbar category dropdown items and category landing page CTAs/links) so modals, drawers, dropdowns, and destination pages animate cleanly from the clicked control's location (`250ms`/`280ms` enter from `scale(0.95)`, `175ms` faster exit).

---

### Task 5: Global `<RollingNumber>` Odometer & Currency Roll System

**Files:**
- Modify: `src/components/showcase/showcaseEffects.css`
- Modify: `src/components/showcase/ShowcaseMicroUI.tsx`
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`
- Modify: `src/components/showcase/QuoteBagDrawer.tsx`
- Modify: `src/components/showcase/HomeProductsSection.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/CustomizeModal.tsx`
- Modify: `src/components/showcase/CategoryLandingClient.tsx`

- [ ] **Step 1:** Implement `.df-roll-slot` directional odometer CSS (`::before { content: attr(data-prev); }` sliding up/down over `240ms cubic-bezier(0.22, 1, 0.36, 1)`) and `<RollingNumber value={n} format="int" | "inr" />` (`rAF` ease-out rollup over `280ms` for Indian `₹` currency values, instant snap under `prefers-reduced-motion`).
- [ ] **Step 2:** Replace static numeric text across **all** changing counters and prices on the whole D2C site: navbar Bag badge, `QuoteBagDrawer` (header count, quantity stepper, line prices, subtotal, delivery remaining, 18% GST, grand total, CTA button), catalog/category counts (`Showing X of Y`, `Load More (+N)`, `View More (N)`), PDP prices/totals/mobile sticky bar, and category hero price.

---

### Task 6: Smooth Product Color & Variant Crossfade Transitions Everywhere

**Files:**
- Modify: `src/components/showcase/showcaseEffects.css`
- Modify: `src/components/showcase/ShowcaseMicroUI.tsx`
- Modify: `src/components/showcase/ShowcaseProductCard.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/CustomizeModal.tsx`
- Modify: `src/components/showcase/CategorySpatialStage.tsx`

- [ ] **Step 1:** Add `.df-swatch-ghost-out` (`200ms` fade + `scale(0.975)` + `blur(3px)`), `.df-swatch-in` (`260ms` fade + `scale(0.975) -> 1`), and `.df-finish-swap` (`200ms` label fade/slide) in `showcaseEffects.css`.
- [ ] **Step 2:** Implement `<CrossfadeProductImage>` in `ShowcaseMicroUI.tsx` using a CSS `backgroundImage` outgoing ghost `<span>` + single incoming `<Image>` (keeping `mix-blend-multiply`, `.df-ph` parallax, and strict single-`<img>` selectors intact).
- [ ] **Step 3:** Wire smooth image + finish label + active swatch dot transitions into `ShowcaseProductCard.tsx` (Home, Catalog, and Category grids), `CategorySpatialStage.tsx` (3D hero swatches), `ProductDetailClient.tsx` (PDP stage, variant tiles, sticky bar), and `CustomizeModal.tsx`.

---

### Task 7: Verification Gate & Live Browser Inspection

**Files:**
- Update: `tests/showcase-d2c-ux.test.js`
- Update: `tests/e2e/showcase.spec.ts`
- Verify: `tests/showcase-landing.test.js`

- [ ] **Step 1:** Add unit assertions for all 6 categories (covering all 95 items), `computeClampedOriginVars`, `<RollingNumber>`, `<CrossfadeProductImage>`, and frameless `ShowcaseProductCard`.
- [ ] **Step 2:** Add E2E test coverage for navbar `Products` category dropdown -> `/showcase/categories/[slug]` 3D stage, scroll layers, color crossfade, and rolling numbers.
- [ ] **Step 3:** Run `node --test tests/showcase-landing.test.js tests/showcase-d2c-ux.test.js`, `npx tsc --noEmit`, `npx eslint src/components/showcase src/app/showcase`, `npm run build` (verifying all 6 static `/showcase/categories/*` routes compile), Playwright E2E, and inspect live pages in the browser.
