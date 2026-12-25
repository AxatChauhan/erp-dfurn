# D'furn Production D2C Showcase Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/showcase` inside `optimistic-carson` into a production-ready, Lujo-inspired D'furn D2C storefront frontend with Geist typography, `#fbf7ef` warm cream styling, matched generated photography, paired-keyframe intro, empty-to-furnished room-wipe hero, 5 category landing pages, Lujo PDP, About, Login, endless looping pages, and clean rewritten tests.

**Architecture:** All storefront routes live under `src/app/showcase/` with scoped `Geist` font and `.df-d2c-root` CSS tokens so the ERP (`/`, `(dashboard)`, `src/app/layout.tsx`, `src/middleware.ts`) remains untouched. A single swappable media manifest (`d2cMediaManifest.ts`) backs all generated imagery under `public/showcase/d2c/`, while `d2cCatalogEnrichment.ts` overlays preview `₹` prices, `L × B × H mm` specs, material families, and wired `*-swatch.webp` macros over `catalogInventory.generated.ts` without editing the generated file. Motion uses GPU-composited GSAP timelines, CSS `clip-path` wipes, View Transitions API with origin-var fallbacks, `CipherText`, `CountUpNumber`/`CountUpPrice`, `PriceShimmer`, and an inert mirrored top-band `InfiniteLoopShell`.

**Tech Stack:** Next.js `16.5.0` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `5`, Tailwind CSS v4, GSAP `3.15.1`, `lucide-react` `1.53.0`, `sonner` `2.0.8`, `node:test`, Playwright `1.64.1`.

**Spec:** `docs/superpowers/specs/2026-12-19-dfurn-d2c-showcase-design.md`

## Global Constraints

- Scope strictly to `/showcase` (`src/app/showcase/`, `src/components/showcase/`, `public/showcase/d2c/`, showcase hook lines in `src/app/globals.css`, and showcase tests); do not alter ERP routes, `src/app/layout.tsx`, or `src/middleware.ts`.
- Do not modify `src/components/showcase/catalogInventory.generated.ts`.
- Font: `Geist` via `next/font/google` (SIL OFL), scoped inside `src/app/showcase/layout.tsx`.
- Colors: `#fbf7ef` canvas, `#f3eee4` soft stage/card plinth, `#e5dfd4` hairline, `#141311` primary ink/active state/CTA, `#5a564f` secondary ink, `#7c766d` muted ink, `#ffffff` lift white; zero `#FF7700` orange on buttons, tabs, chips, cursors, or borders.
- Copy: zero em dashes (`—`) in user-facing text (use `·` for separators and en dash `–` for missing values); dimensions formatted `L <num> × B <num> × H <num> mm` (`B` for Breadth); prices formatted `₹` (`en-IN`).
- Pricing visibility: show `PriceShimmer` + `CountUpPrice` `₹` prices strictly on product cards, PDP body, PDP sticky `ADD TO CART` bar, and Cart drawer; never on hero overlays, intro frames, category accordion strips, rigidity/customization/journey banners, or navbar mega-menu.
- Modern web rules: declare `transition-behavior: allow-discrete` separately after `transition` shorthand; include `overlay` and Firefox `data-closing` exit fallback for top-layer animated popovers/dialogs; wrap `document.startViewTransition` with support check, unique `view-transition-name` cleanup, `fit-content` on transitioned text, and focus routing (`tabindex="-1"`); gate CSS scroll-driven animations behind `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))`; handle `prefers-reduced-motion` per rule (never global `animation-duration: 0.01ms`) and expose visible keyboard-accessible Pause/Skip controls on auto-running motion > 5s (WCAG 2.2.2).
- Local-only repository: never run `git push`.

## Review Focus

1. **Rapid scroll reversal and tiny touch jitter near the bottom loop wrap:** `InfiniteLoopShell` must not ping-pong between bottom and `scrollY = 0` or hijack momentum during anchor-hash jumps or open drawers (pinned by cooldown + direction + lock tests in Task 2 and Task 4).
2. **Focus trap or duplicate screen-reader reading inside the endless loop clone:** the mirrored top-band clone rendered after the footer must carry both `aria-hidden="true"` and `inert`, and never duplicate `id` attributes or focusable controls into the tab order (pinned by tests in Task 4 and Task 9).
3. **Unpriced/legacy SKU edge cases or missing lifestyle image keys:** every SKU returned by `D2C_PRODUCTS` (all 91 enriched inventory SKUs + 16 preview SKUs) must resolve to a positive `numericPrice`, valid `L ... × B ... × H ... mm` dimensions, non-empty `swatches[]`, and a valid `lifestyleImage` URL on disk (pinned by `tests/d2c-catalog.test.js` in Task 3).
4. **Reduced motion leaving content invisible (`opacity: 0`):** `CipherText`, `RoomWalkIntro`, `RoomWipeHero`, `ProcessJourneySection`, and `d2cEffects.css` must display final legible text/frames immediately when `prefers-reduced-motion: reduce` is active (pinned by Playwright reduced-motion test in Task 9).
5. **Navbar hiding while keyboard users tab inside `<header>` or while an overlay/mega-menu is open:** `ShowcaseNavbar` must stay pinned visible whenever a menu/search/account/cart overlay is open or `focus-within` matches `<header>`, and never hide during scroll-up (pinned by unit logic test in Task 2 and Playwright test in Task 9).

---

### Task 1: Generate Cohesive D2C Media Set and Swappable Media Manifest

**Files:**
- Create: `public/showcase/d2c/**` (~55 generated images across `intro/`, `hero/`, `categories/`, `rigidity/`, `custom/`, `journey/`, `lifestyle/`, `preview-products/`, `pages/`)
- Create: `src/components/showcase/d2cMediaManifest.ts`
- Test: `tests/d2c-media-manifest.test.js`

**Interfaces:**
- Produces: `D2C_MEDIA` (typed nested constant exporting every image URL path for intro beats `01..07`, hero room pairs `{ empty, furnished }` for all 5 categories, category strip portraits, rigidity macros, customization visuals, 5 journey step frames `00..100`, 10 bestseller lifestyle shots + 5 category lifestyle fallbacks, 16 preview product cutouts, and About/Login banners), plus `getLifestyleFallbackForCategory(categorySlug)` returning a valid `/showcase/d2c/lifestyle/...` URL.

- [ ] **Step 1: Generate Intro (`01`..`07`), Hero Room Pairs (`living`, `bedroom`, `outdoor`, `wfh`, `foyers` empty + furnished), and Category Portraits (`cat-*`)**
  Dispatch parallel `image-generator` subagent calls saving high-resolution warm architectural imagery directly to `public/showcase/d2c/intro/`, `public/showcase/d2c/hero/`, and `public/showcase/d2c/categories/`. For paired empty/furnished rooms and intro beats `02` -> `03` and `05` -> `06`, generate the empty room first and pass it as a reference image to generate the furnished version so camera perspective matches for horizontal wipes. Keep warm cream/travertine/teak palette, Indian contemporary styling, seated eye height, and calm upper-left wall/sky space on hero rooms.

- [ ] **Step 2: Generate Rigidity (`3`), Customization (`2`), 0-100 Journey (`5`), About/Login (`2`), Lifestyle Hover (`10` featured + `5` category fallbacks), and Preview Product Cutouts (`16`)**
  Dispatch parallel `image-generator` calls saving to `public/showcase/d2c/rigidity/`, `custom/`, `journey/`, `pages/`, `lifestyle/`, and `preview-products/`. Match `#f3eee4` seamless background on all 16 preview product cutouts (`4` Bedroom, `4` WFH, `4` Foyers, `4` Living Lounge Chairs/Side Tables).

- [ ] **Step 3: Write failing manifest integrity test `tests/d2c-media-manifest.test.js`**
  Assert every string path exported from `D2C_MEDIA` starts with `/showcase/d2c/`, points to an existing file in `public/` with size `> 5000` bytes, includes all 5 hero pairs with distinct `empty !== furnished` URLs, and includes all 7 intro frames and 5 journey frames.

- [ ] **Step 4: Run test to verify failure**
  Run: `node --test tests/d2c-media-manifest.test.js`
  Expected: FAIL (`d2cMediaManifest.ts` not found)

- [ ] **Step 5: Create `src/components/showcase/d2cMediaManifest.ts`**
  Export `D2C_MEDIA` and `getLifestyleFallbackForCategory(slug: string): string` referencing every generated image. Keep zero hardcoded paths elsewhere in components.

- [ ] **Step 6: Run test to verify pass**
  Run: `node --test tests/d2c-media-manifest.test.js`
  Expected: PASS (all manifest paths verified on disk)

- [ ] **Step 7: Commit**
  ```bash
  git add public/showcase/d2c src/components/showcase/d2cMediaManifest.ts tests/d2c-media-manifest.test.js
  git commit -m "feat(showcase): generate matched D2C photography and swappable media manifest"
  ```

---

### Task 2: Design Tokens, Scoped Geist Font, Legacy CSS Hook Update & Pure Motion Helpers

**Files:**
- Modify: `src/app/showcase/layout.tsx`
- Modify: `src/app/globals.css:50-60`
- Create: `src/components/showcase/d2cEffects.css`
- Create: `src/components/showcase/d2cMotionUtils.ts`
- Test: `tests/d2c-motion-utils.test.js`

**Interfaces:**
- Produces in `d2cMotionUtils.ts`:
  - `computeCipherFrame(targetText: string, progress: number, seed?: number): string`
  - `interpolateCountValue(from: number, to: number, progress: number): number`
  - `computeNavbarHidden(state: { scrollY: number; prevScrollY: number; currentlyHidden: boolean; overlayOpen: boolean; headerFocused: boolean }): boolean`
  - `shouldTriggerLoopWrap(state: { scrollY: number; wrapLineY: number; lastWrapAt: number; now: number; locked: boolean; hashActive: boolean; reducedMotion: boolean }): boolean`
  - `computeRoomWipeState(normalizedProgress: number, roomCount: number): { roomIndex: number; wipeProgress: number; roomTransitionProgress: number }`
  - `formatDimensionsMm(l: number, b: number, h: number): string` (returns `L 1400 × B 700 × H 750 mm`)

- [ ] **Step 1: Write failing tests in `tests/d2c-motion-utils.test.js`**
  Assert:
  - `computeCipherFrame('Living room', 0)` contains non-space scramble chars and preserves spaces; `progress === 1` returns exact `'Living room'`.
  - `interpolateCountValue(10000, 42900, 0)` === `10000`, `(10000, 42900, 1)` === `42900`, monotonic ease-out at `0.5` (`> 26450`).
  - `computeNavbarHidden`: hides when scrolling down `> 6px` past `80px`; reveals when scrolling up `< -6px`; reveals when `scrollY <= 48`; stays visible when `overlayOpen === true` or `headerFocused === true` even while scrolling down.
  - `shouldTriggerLoopWrap`: returns `true` only when `scrollY >= wrapLineY`, `now - lastWrapAt >= 400`, `!locked`, `!hashActive`, `!reducedMotion`; returns `false` inside cooldown or when `locked`/`hashActive`/`reducedMotion` is `true`.
  - `computeRoomWipeState`: maps `0..1` cleanly across `roomCount = 5` without out-of-bounds index; yields `wipeProgress` in `[0, 1]` progressing empty -> furnished within each room segment.
  - `formatDimensionsMm(1400, 700, 750)` === `'L 1400 × B 700 × H 750 mm'`.

- [ ] **Step 2: Run test to verify failure**
  Run: `node --test tests/d2c-motion-utils.test.js`
  Expected: FAIL (`d2cMotionUtils.ts` not found)

- [ ] **Step 3: Implement `src/components/showcase/d2cMotionUtils.ts`**
  Pure, zero-DOM TypeScript functions compatible with Node native type-stripping (no enums, no parameter properties).

- [ ] **Step 4: Run test to verify pass**
  Run: `node --test tests/d2c-motion-utils.test.js`
  Expected: PASS

- [ ] **Step 5: Update `src/app/showcase/layout.tsx`, `src/app/globals.css`, and create `src/components/showcase/d2cEffects.css`**
  - In `src/app/showcase/layout.tsx`: load `Geist` (`subsets: ['latin']`, `weight: ['300','400','500','600','700']`, `variable: '--font-geist'`), import `d2cEffects.css`, wrap children in `<div className={`${geist.variable} df-d2c-root`}>`, and update prepaint script to check `dfurn_d2c_intro_seen` and set `document.documentElement.dataset.d2cIntro = 'skip'`.
  - In `src/app/globals.css:52-58`: replace `[data-dfurn-intro="skip"] [data-factory-loader]` with `[data-d2c-intro="skip"] [data-d2c-intro-overlay] { display: none; }` and `[data-d2c-intro="skip"] [data-testid="d2c-navbar-logo"] { opacity: 1 !important; }`.
  - In `src/components/showcase/d2cEffects.css`: define `--d2c-bg: #fbf7ef`, `--d2c-surface: #f3eee4`, `--d2c-line: #e5dfd4`, `--d2c-ink: #141311`, `--d2c-ink-2: #5a564f`, `--d2c-muted: #7c766d`, `--d2c-white: #ffffff`, `.df-price-shimmer` (`background-clip: text` diagonal specular sweep with dark/light variants), `.df-origin-expand` (`@starting-style` + `transition-behavior: allow-discrete` declared separately after `transition`), top-layer popover/dialog `[data-closing]` fallback, `::view-transition-*` rules (with `prefers-reduced-motion: reduce` turning off VT animations), and `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))` progress utility.

- [ ] **Step 6: Verify TypeScript compilation**
  Run: `npx tsc --noEmit`
  Expected: PASS (0 errors)

- [ ] **Step 7: Commit**
  ```bash
  git add src/app/showcase/layout.tsx src/app/globals.css src/components/showcase/d2cEffects.css src/components/showcase/d2cMotionUtils.ts tests/d2c-motion-utils.test.js
  git commit -m "feat(showcase): add Geist D2C design tokens, shimmer CSS, and motion helpers"
  ```

---

### Task 3: Swatch Macro Index, Preview Catalog Enrichment, 16 Curated SKUs & 5-Category Taxonomy

**Files:**
- Create: `scripts/generate-d2c-swatch-map.mjs` (one-off local generator)
- Create: `src/components/showcase/d2cSwatchMacros.generated.ts`
- Create: `src/components/showcase/d2cPreviewProducts.ts`
- Create: `src/components/showcase/d2cCatalogEnrichment.ts`
- Modify: `src/components/showcase/showcaseCategories.ts`
- Modify: `src/components/showcase/showcaseData.ts`
- Test: `tests/d2c-catalog.test.js`

**Interfaces:**
- Produces:
  - `D2C_PRIMARY_CATEGORIES` (`living`, `bedroom`, `outdoor`, `work-from-home`, `foyers`), `LEGACY_CATEGORY_REDIRECTS` (`sofas`, `outdoor-sofas`, `outdoor-chairs`, `outdoor-tables`, `swings`, `loungers` -> `{ slug, range }`), `MEGA_MENU_RANGES`, `rangeSlugToLabel(slug: string): string | null`, `getProductsByCategoryAndRange(products, categorySlug, rangeSlug?)`.
  - `D2C_PRODUCTS: D2CProduct[]` extending `ShowcaseProduct` with:
    - `primaryCategories: PrimaryCategorySlug[]` (`Swings` appear in both `'living'` and `'outdoor'`)
    - `rangeSlug: string` and `rangeLabel: string`
    - `materialFamily: 'Boucle' | 'Outdoor Acrylic' | 'Star Rope' | 'Flat Wicker' | 'Solid Timber'`
    - `swatchMacroImage: string`
    - `lifestyleImage: string`
    - `fabricGallery: { name: string; family: string; hex: string; image: string; macroImage: string }[]`
    - `isPreviewPricing: boolean`
    - `isBestseller?: boolean`
    - `pairsWithIds?: string[]`

- [ ] **Step 1: Generate `src/components/showcase/d2cSwatchMacros.generated.ts`**
  Run `node scripts/generate-d2c-swatch-map.mjs` scanning `public/photos/products/<id>/*-swatch.webp` (picking the first macro per product plus all color-named swatch macros) and writing a clean typed record `SWATCH_MACRO_MAP: Record<string, Record<string, string>>`.

- [ ] **Step 2: Write failing catalog contract test `tests/d2c-catalog.test.js`**
  Assert:
  - `D2C_PRIMARY_CATEGORIES` has exact slugs `['living','bedroom','outdoor','work-from-home','foyers']`.
  - `D2C_PRODUCTS.length >= 107` (91 existing inventory SKUs untouched in `catalogInventory.generated.ts` + 16 curated preview SKUs).
  - Every product has `numericPrice > 0`, formatted `priceLabel` starting with `₹`, `dimensions` matching `/^L \d+ × B \d+ × H \d+ mm$/`, `swatches.length >= 1`, `lifestyleImage` starting with `/showcase/d2c/`, and `swatchMacroImage` non-empty.
  - Zero em dashes (`—`) in `name`, `tagline`, `materials`, `dimensions`, `highlights`, or `specs`.
  - All 5 categories and every declared sub-range slug return `>= 1` product; `swings` appear in both `living` and `outdoor`.
  - All 6 legacy category slugs resolve in `LEGACY_CATEGORY_REDIRECTS` (`swings` -> `outdoor`, `range: 'swings'`).

- [ ] **Step 3: Run test to verify failure**
  Run: `node --test tests/d2c-catalog.test.js`
  Expected: FAIL (`d2cCatalogEnrichment.ts` / updated exports missing)

- [ ] **Step 4: Create `d2cPreviewProducts.ts`, `d2cCatalogEnrichment.ts`, and update `showcaseCategories.ts` + `showcaseData.ts`**
  - Keep `catalogInventory.generated.ts` 100% untouched.
  - Author 16 curated preview SKUs (4 Bedroom, 4 Work from Home, 4 Foyers, 4 Living fillers: 2 Lounge Chairs + 2 Side Tables) using `D2C_MEDIA.previewProducts` and `D2C_MEDIA.lifestyle`.
  - Enrich all 91 inventory SKUs with deterministic realistic preview `₹` prices (for the 81 Outdoor SKUs where `numericPrice === 0`), `L × B × H mm` specs, material-family groups, multi-swatch matrices (`*-swatch.webp` wired via `SWATCH_MACRO_MAP`), `lifestyleImage` (bespoke for 10 bestsellers, category fallback otherwise), `isBestseller` flags, and `pairsWithIds`.
  - Expose canonical kebab-case range slugs and legacy redirect map in `showcaseCategories.ts`. Remove `EN_HI_COPY` from `showcaseData.ts`.

- [ ] **Step 5: Run test to verify pass**
  Run: `node --test tests/d2c-catalog.test.js`
  Expected: PASS

- [ ] **Step 6: Commit**
  ```bash
  git add scripts/generate-d2c-swatch-map.mjs src/components/showcase/d2cSwatchMacros.generated.ts src/components/showcase/d2cPreviewProducts.ts src/components/showcase/d2cCatalogEnrichment.ts src/components/showcase/showcaseCategories.ts src/components/showcase/showcaseData.ts tests/d2c-catalog.test.js
  git commit -m "feat(showcase): add preview catalog enrichment, 16 new SKUs, and 5-category taxonomy"
  ```

---

### Task 4: Micro-Interaction Primitives, InfiniteLoopShell, Context Upgrade & Legacy Cleanup

**Files:**
- Create: `src/components/showcase/CipherText.tsx`
- Create: `src/components/showcase/CountUpValue.tsx`
- Create: `src/components/showcase/InfiniteLoopShell.tsx`
- Modify: `src/components/showcase/ShowcaseContext.tsx`
- Delete: `src/components/showcase/CustomCursor.tsx`, `FactoryApertureLoader.tsx`, `CustomizeModal.tsx`, `HeroSection.tsx`, `HomeProductsSection.tsx`, `RigidityMacroSection.tsx`, `StageCraftOverlay.tsx`, `StageCraftOverlay.css`, `ShopTheLookSection.tsx`, `FloatingFooterSection.tsx`, `CategorySpatialStage.tsx`, and `src/components/showcase/chair3d/` (all files inside)

**Interfaces:**
- Produces:
  - `CipherText({ text, as?, className?, triggerKey?, inView?, durationMs? })`
  - `CountUpNumber({ value, durationMs?, suffix?, prefix?, className?, padStart? })`
  - `CountUpPrice({ value, tone?: 'dark' | 'light', className? })` (renders `CountUpNumber` formatted `₹en-IN` wrapped in `.df-price-shimmer`)
  - `InfiniteLoopShell({ topBand, children, footer })` (renders children + footer + inert `aria-hidden="true"` `topBand` clone + eased wrap logic using `shouldTriggerLoopWrap`)
  - `useShowcase()` exposing: `selectedSwatches`, `selectSwatch`, `bagItems` (`localStorage` persisted), `bagCount`, `addToBag`, `updateBagQuantity`, `removeFromBag`, `clearBag`, `savedSwatches` (`localStorage` persisted), `saveSwatchSample(swatch)`, `searchOpen`, `openSearch(el?)`, `closeSearch()`, `accountOpen`, `openAccount(el?)`, `closeAccount()`, `bagOpen`, `openBag(el?)`, `closeBag()`, `searchQuery`, `setSearchQuery`, `user`, `signIn(email, name?)`, `signUp(name, email)`, `signOut()`, `navOrigin`, `navigateWithOrigin(href, el?, vtName?)`, `introState`, `completeIntro`, `skipIntro`, `replayIntro`, `isOverlayOpen`.

- [ ] **Step 1: Implement `CipherText.tsx` and `CountUpValue.tsx`**
  - `CipherText` uses `computeCipherFrame` via `requestAnimationFrame`, announces final text cleanly via `aria-label` / sr-only span + `aria-hidden="true"` animated span, triggers on prop change or `IntersectionObserver`, and skips scramble instantly on `prefers-reduced-motion: reduce`.
  - `CountUpNumber` & `CountUpPrice` use `interpolateCountValue`, `tabular-nums`, Indian formatting (`toLocaleString('en-IN')`), and `.df-price-shimmer` (`.df-price-shimmer-light` for dark pill buttons).

- [ ] **Step 2: Implement `InfiniteLoopShell.tsx`**
  - Render `<main>`, `{footer}`, and `<div aria-hidden="true" inert data-d2c-loop-clone="true" className="select-none pointer-events-none">{topBand}</div>`.
  - On scroll, pass `{ scrollY, wrapLineY, lastWrapAt, now, locked: isOverlayOpen, hashActive, reducedMotion }` into `shouldTriggerLoopWrap`; when triggered, wait briefly or apply ease-in visual hairline progress bar, then `window.scrollTo({ top: 0, behavior: 'instant' })`. Under `prefers-reduced-motion: reduce`, show a quiet centered `"Back to top"` button at the top of the bottom band instead of auto-wrapping.

- [ ] **Step 3: Upgrade `ShowcaseContext.tsx` & remove retired legacy components**
  - Remove `CustomCursor`, `CustomizeModal`, `language`/`EN_HI` state, and old `FactoryApertureLoader` references.
  - Add `localStorage` persistence for `dfurn_d2c_bag_v1` and `dfurn_d2c_swatches_v1`, `sessionStorage` persistence for `dfurn_d2c_user_v1` and `dfurn_d2c_intro_seen`.
  - Implement `navigateWithOrigin(href, el, vtName?)`: captures origin, emits subtle beacon, wraps `router.push(href)` in `document.startViewTransition` when supported (cleaning temporary `view-transition-name` and routing focus to `[data-d2c-page-heading]` on `finished`).
  - Delete all retired legacy component files and `src/components/showcase/chair3d/`.

- [ ] **Step 4: Run `npx tsc --noEmit`**
  Expected: check for any leftover imports from deleted files and confirm 0 errors inside Task 4 files (remaining route callers will be replaced in Tasks 5-8; note temporary breakages until Task 8 or remove dead imports in the same pass). Actually check cleanly once Tasks 5-8 replace route callers, or verify new files individually via `npx tsc --noEmit` checking only new errors.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/showcase/CipherText.tsx src/components/showcase/CountUpValue.tsx src/components/showcase/InfiniteLoopShell.tsx src/components/showcase/ShowcaseContext.tsx
  git add -u src/components/showcase
  git commit -m "feat(showcase): add CipherText, CountUpPrice, InfiniteLoopShell and retire legacy components"
  ```

---

### Task 5: Lujo Navbar, Mega-Menu, Search Overlay, Account Sheet, Restyled Cart Drawer & Footer

**Files:**
- Rewrite: `src/components/showcase/ShowcaseNavbar.tsx`
- Create: `src/components/showcase/SearchOverlay.tsx`
- Create: `src/components/showcase/AccountSheet.tsx`
- Modify: `src/components/showcase/QuoteBagDrawer.tsx`
- Create: `src/components/showcase/D2cFooter.tsx`

**Interfaces:**
- Consumes: `useShowcase`, `MEGA_MENU_RANGES`, `D2C_PRIMARY_CATEGORIES`, `D2C_PRODUCTS`, `D2C_MEDIA`, `CipherText`, `CountUpNumber`, `CountUpPrice`, `computeNavbarHidden`, `quotePricing.ts`.
- Produces: `ShowcaseNavbar({ transparentAtTop?: boolean })`, `SearchOverlay()`, `AccountSheet()`, `QuoteBagDrawer(...)`, `D2cFooter()`.

- [ ] **Step 1: Rewrite `ShowcaseNavbar.tsx`**
  - Single `<header>` + single `<nav aria-label="Primary">` matching Lujo: left `d'furn` wordmark (`data-testid="d2c-navbar-logo"`), center-left `Products` (button with `aria-expanded`, `aria-controls="d2c-mega-menu"`) & `About` (`<Link href="/showcase/about">`), right icon buttons `Search`, `Account`, `Cart` (badge via `CountUpNumber`). Zero extra links.
  - Hide-on-scroll-down / show-on-scroll-up driven by `computeNavbarHidden` (`translateY(-100%)` compositor transform); stays visible on focus-within or open overlay.
  - Hover + click full-width flat `#fbf7ef` mega-menu with `::before` hover bridge: left vertical list of ranges (`MEGA_MENU_RANGES` + `Shop all`), right 2 crisp editorial photo cards (hovered range preview image + `CipherText` label on left, `About D'furn` using `D2C_MEDIA.pages.aboutWorkshop` on right). Responsive mobile sheet using same semantic `<nav>` list.
  - Include `aria-current="page"` with non-color underline indicator (`≥ 3:1` contrast).

- [ ] **Step 2: Build `SearchOverlay.tsx` and `AccountSheet.tsx`**
  - Both expand cleanly from their navbar icon button using `computeClampedOriginVars` + `@starting-style` + `transition-behavior: allow-discrete` + Escape/backdrop close + focus restoration.
  - `SearchOverlay`: deferred search (`useDeferredValue`) using `filterProductsByQuery`, showing live `CountUpNumber` result count, `CipherText` status, and frameless product result cards with hover lifestyle swap and `PriceShimmer`.
  - `AccountSheet`: signed-out state links to `/showcase/login`; signed-in mock member shows name (`CipherText`), saved swatches (`CountUpNumber` + swatch chips), sample orders, and `Sign out`.

- [ ] **Step 3: Restyle `QuoteBagDrawer.tsx` & create `D2cFooter.tsx`**
  - Update `QuoteBagDrawer.tsx` palette strictly to `#fbf7ef` / `#f3eee4` / `#e5dfd4` / `#141311` (zero `#FF7700`), use `CountUpPrice` + `PriceShimmer` on line totals/subtotal/grand total, keep all `quotePricing.ts` behaviors (`B2C/B2B`, `₹50k`/`₹2.5k`, `18% GST`, pincode suggestions, WhatsApp handoff, ref code).
  - Create `D2cFooter.tsx`: deep `#141311` editorial footer with `#fbf7ef` typography, columns for Categories, Ranges, Studio & About, Account & Support, newsletter input with inline validation, `Replay intro` button, and `© 2026 D'furn Modular Systems · Made in India`.

- [ ] **Step 4: Commit**
  ```bash
  git add src/components/showcase/ShowcaseNavbar.tsx src/components/showcase/SearchOverlay.tsx src/components/showcase/AccountSheet.tsx src/components/showcase/QuoteBagDrawer.tsx src/components/showcase/D2cFooter.tsx
  git commit -m "feat(showcase): build Lujo navbar, mega-menu, search, account sheet, cart and footer"
  ```

---

### Task 6: Cinematic 7-Beat Intro (`RoomWalkIntro.tsx`) & Frameless Product Card (`ShowcaseProductCard.tsx`)

**Files:**
- Create: `src/components/showcase/RoomWalkIntro.tsx`
- Rewrite: `src/components/showcase/ShowcaseProductCard.tsx`

**Interfaces:**
- Produces:
  - `RoomWalkIntro()`: reads `introState`, `completeIntro`, `skipIntro` from `useShowcase()`, images from `D2C_MEDIA.intro`, renders full-screen overlay (`data-d2c-intro-overlay="true"`) with GSAP timeline across all 7 beats, visible `Skip intro` and `Pause` / `Play` buttons (WCAG 2.2.2), and subtle crisp SVG `d'furn` logo match-cut in beat 7 into `[data-testid="d2c-navbar-logo"]`.
  - `ShowcaseProductCard({ product, selectedSwatchIndex, staggerIndex?, onSelectSwatch, onAddToBag, onNavigate? })`: frameless `#f3eee4` plinth card on `#fbf7ef`, swatch dots (`28px` hit targets), hover/focus-within smooth crossfade to `product.lifestyleImage` (`In a room` micro-tag), `CipherText` finish/title update, `CountUpPrice` + `PriceShimmer`, quick `Add` pill with pulse-confirm.

- [ ] **Step 1: Implement `RoomWalkIntro.tsx`**
  - 7 GSAP timeline beats (~8.5s total): (1) exterior door panels open + forward camera zoom; (2) empty living room + `CipherText` caption; (3) horizontal wipe/morph to festive furnished room; (4) pan to sliding glass door + panes slide apart horizontally; (5) empty outdoor terrace pan/zoom; (6) morph to furnished outdoor space; (7) zoom into armrest close-up + crisp SVG `d'furn` subtle badge match-cutting up toward header logo while curtain fades.
  - Under `prefers-reduced-motion: reduce`, skip/resolve immediately to `done`. When `Pause` is clicked, pause GSAP timeline cleanly (button label toggles `Pause`/`Play` without `aria-pressed`).

- [ ] **Step 2: Rewrite `ShowcaseProductCard.tsx`**
  - Strictly Lujo frameless aesthetic (no drop-shadow card box, no orange accents).
  - Default image: cutout for active swatch (prefetched on swatch hover/focus).
  - Hover/focus-within: crossfade + subtle scale (`1 -> 1.03`) to `product.lifestyleImage`.
  - Price: `CountUpPrice` (`tone="dark"`) with `.df-price-shimmer`.

- [ ] **Step 3: Commit**
  ```bash
  git add src/components/showcase/RoomWalkIntro.tsx src/components/showcase/ShowcaseProductCard.tsx
  git commit -m "feat(showcase): add 7-beat doorway intro and frameless lifestyle-swap product card"
  ```

---

### Task 7: Home Page Sections & Assembly (`/showcase`)

**Files:**
- Create: `src/components/showcase/RoomWipeHero.tsx`
- Create: `src/components/showcase/CategoryAccordionSection.tsx`
- Create: `src/components/showcase/OutdoorRigiditySection.tsx`
- Create: `src/components/showcase/BestsellersSection.tsx`
- Create: `src/components/showcase/CustomizationFlexSection.tsx`
- Create: `src/components/showcase/ProcessJourneySection.tsx`
- Rewrite: `src/components/showcase/ShowcaseClient.tsx`

**Interfaces:**
- Consumes: `D2C_MEDIA`, `D2C_PRIMARY_CATEGORIES`, `D2C_PRODUCTS`, `computeRoomWipeState`, `CipherText`, `CountUpNumber`, `ShowcaseProductCard`, `InfiniteLoopShell`, `ShowcaseNavbar`, `D2cFooter`, `RoomWalkIntro`.

- [ ] **Step 1: Implement `RoomWipeHero.tsx`**
  - Sticky `100svh` scroll stage walking through `Living`, `Bedroom`, `Outdoor`, `Work from Home`, and `Foyers`.
  - Each room transitions from `empty` -> `furnished` via GPU-composited horizontal `clip-path: inset(0 calc((1 - wipe) * 100%) 0 0)` + gentle scale/contrast morph settle, then smoothly transitions to next room's empty state (no middle arched doorway).
  - Top-left editorial overlay (`01 / 05` `CountUpNumber`, `CipherText` room title + tagline, `Explore <Room>` origin-transition link; **zero prices**). Right-edge minimal vertical index with jump buttons. Gentle scroll settle debounce when stopping mid-wipe.

- [ ] **Step 2: Implement `CategoryAccordionSection.tsx`**
  - 5 side-by-side panels (`01 Living` .. `05 Foyers`) matching `autoexpanding_category_explore_section_homepage.png` on `#fbf7ef`.
  - Active panel expands smoothly via flex transition showing full photo, `CipherText` title/description, `EXPLORE <CATEGORY> ↗` link; collapsed panels show vertical title + index + `+`.
  - Auto-cycles every 5s; pauses on hover/focus/click; includes visible Pause/Play button (WCAG 2.2.2). Stacks cleanly on mobile.

- [ ] **Step 3: Implement `OutdoorRigiditySection.tsx`, `BestsellersSection.tsx`, `CustomizationFlexSection.tsx`, and `ProcessJourneySection.tsx`**
  - `OutdoorRigiditySection`: outdoor proof gallery (`water-beading`, `aluminum-weld`, `liveliness-sun`, plus `factory-montage.mp4`/`.webm` micro-loop with Pause/Play toggle), interactive proof tabs, `CountUpNumber` metrics (`2,000+` UV hrs, `45` min dry time, `2.0` mm gauge, `150` kg load).
  - `BestsellersSection`: 4-col frameless grid of curated `isBestseller` items with `ShowcaseProductCard` (`PriceShimmer` + hover lifestyle swap).
  - `CustomizationFlexSection`: interactive finish matrix across `Boucle`, `Outdoor Acrylic`, `Star Rope`, `Flat Wicker`, `Solid Timber`, powder coats, and custom `L × B × H mm` dimension readout with live preview morph and `CountUpNumber` breadth stats (`42+`, `18`, `12`, `100%`).
  - `ProcessJourneySection`: pinned sticky scroll-and-morph timeline stepping `00` -> `100` (`Ordered` -> `Received` -> `Crafted` -> `Dispatched` -> `Delivered`) with giant tabular `CountUpNumber`, hairline progress bar, `clip-path`/scale image morphs, and `CipherText` step captions.

- [ ] **Step 4: Rewrite `ShowcaseClient.tsx`**
  - Compose `RoomWalkIntro`, `ShowcaseNavbar` (`transparentAtTop`), `InfiniteLoopShell` (passing a static non-sticky visual clone of Room 1 empty/furnished hero as `topBand`, all 6 Home sections as `children`, and `D2cFooter` as `footer`).

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/showcase/RoomWipeHero.tsx src/components/showcase/CategoryAccordionSection.tsx src/components/showcase/OutdoorRigiditySection.tsx src/components/showcase/BestsellersSection.tsx src/components/showcase/CustomizationFlexSection.tsx src/components/showcase/ProcessJourneySection.tsx src/components/showcase/ShowcaseClient.tsx
  git commit -m "feat(showcase): assemble Home page with room-wipe hero and signature scroll sections"
  ```

---

### Task 8: Products Catalog, 5 Category Landings, Lujo PDP, About & Login Pages

**Files:**
- Rewrite: `src/components/showcase/ProductsCatalogClient.tsx`
- Rewrite: `src/components/showcase/CategoryLandingClient.tsx`
- Rewrite: `src/app/showcase/categories/[slug]/page.tsx`
- Rewrite: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/app/showcase/products/[id]/page.tsx`
- Create: `src/components/showcase/AboutClient.tsx`
- Create: `src/app/showcase/about/page.tsx`
- Create: `src/components/showcase/LoginClient.tsx`
- Create: `src/app/showcase/login/page.tsx`

**Interfaces:**
- Consumes: `D2C_PRODUCTS`, `D2C_PRIMARY_CATEGORIES`, `LEGACY_CATEGORY_REDIRECTS`, `getProductsByCategoryAndRange`, `ShowcaseNavbar`, `D2cFooter`, `InfiniteLoopShell`, `ShowcaseProductCard`, `CipherText`, `CountUpPrice`, `CountUpNumber`, `useShowcase`.

- [ ] **Step 1: Rewrite `ProductsCatalogClient.tsx` and `CategoryLandingClient.tsx` + category route**
  - Match `product_category_selected_page.png`: generous `#fbf7ef` masthead (large Geist title + 2-line intro), sticky horizontal uppercase tabs (`ALL`, `LIVING`, `BEDROOM`, `OUTDOOR`, `WORK FROM HOME`, `FOYERS` on Products; sub-ranges synced to `?range=` on Category pages), right-side `FILTER` slide-over drawer (range, material family, price tier, weather rating) and `VIEW` density switcher (`2` / `3` / `4` col).
  - In `src/app/showcase/categories/[slug]/page.tsx`: `generateStaticParams` returns the 5 primary slugs + 6 legacy slugs; legacy slugs immediately `redirect('/showcase/categories/' + target.slug + '?range=' + target.range)`.
  - Wrap both in `InfiniteLoopShell` with inert cloned masthead as `topBand`.

- [ ] **Step 2: Rewrite `ProductDetailClient.tsx` & update `src/app/showcase/products/[id]/page.tsx`**
  - Match `product_page_1.png` + `products_page_2.png`:
    - Top 3-column full-bleed strip (studio product, lifestyle in-use, fabric macro; horizontal snap carousel on mobile).
    - Sticky bottom bar (title left, active swatch dropdown center, black pill `ADD TO CART · ₹XX,XXX` right with `CountUpPrice` + `PriceShimmer` light variant).
    - Lower 3-col body: Left (eyebrow, description, `CountUpPrice` + `PriceShimmer`, highlights bullets, `L × B × H mm` dimensions, `Pairs well with` compact cards); Center (`#f3eee4` tall stage with `PRODUCT` / `FABRIC` toggle switching cutout vs macro); Right (material family underline tabs, square swatch matrix with crisp white dot on selected swatch, `CipherText` swatch name, `Request a Sample` button wiring `saveSwatchSample`, specs accordion).
  - Update `products/[id]/page.tsx` to read from `D2C_PRODUCTS` (covering all 91 enriched + 16 preview SKUs).

- [ ] **Step 3: Create `/showcase/about` and `/showcase/login`**
  - `AboutClient.tsx`: calm `#fbf7ef` editorial narrative, `about-workshop.jpg`, material philosophy trio, `factory-montage.mp4`/`.webm` micro-loop with Pause/Play, `CountUpNumber` studio metrics, showroom contact CTA, wrapped in `InfiniteLoopShell`.
  - `LoginClient.tsx`: split editorial screen (`login-editorial.jpg` left, minimal `Sign in` / `Create account` toggle right with `CipherText` heading, underline inputs, password reveal, inline validation, black pill submit setting mock auth via `useShowcase().signIn/signUp`, clear frontend-preview note), wrapped in `InfiniteLoopShell`.

- [ ] **Step 4: Run `npx tsc --noEmit` to confirm entire app compiles cleanly**
  Run: `npx tsc --noEmit`
  Expected: PASS (0 errors)

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/showcase/ProductsCatalogClient.tsx src/components/showcase/CategoryLandingClient.tsx src/components/showcase/ProductDetailClient.tsx src/components/showcase/AboutClient.tsx src/components/showcase/LoginClient.tsx src/app/showcase
  git commit -m "feat(showcase): implement Products, 5 Category Landings, Lujo PDP, About and Login pages"
  ```

---

### Task 9: Rewrite Showcase Tests, Full Verification Gate & Live Browser Check

**Files:**
- Rewrite: `tests/showcase-landing.test.js`
- Rewrite: `tests/showcase-d2c-ux.test.js`
- Rewrite: `tests/e2e/showcase.spec.ts`

- [ ] **Step 1: Rewrite `tests/showcase-landing.test.js` and `tests/showcase-d2c-ux.test.js`**
  Assert the new D2C contract:
  - `#fbf7ef`, `#141311`, `Geist` font wired in `/showcase/layout.tsx`, zero `#FF7700` orange buttons/tabs/cursor inside `src/components/showcase/`.
  - Zero em dashes (`—`) in user-facing copy across `src/components/showcase/` and `src/app/showcase/`.
  - `InfiniteLoopShell` renders `aria-hidden="true"` and `inert` on loop clone.
  - Pricing (`PriceShimmer` / `CountUpPrice`) appears on ProductCard, PDP, sticky bar, and Cart drawer, and NOT inside `RoomWipeHero`, `RoomWalkIntro`, `CategoryAccordionSection`, `OutdoorRigiditySection`, `CustomizationFlexSection`, or `ProcessJourneySection`.
  - All `quotePricing.ts` and `searchUtils.ts` unit checks preserved and passing.
  - Legacy retired files (`CustomCursor.tsx`, `FactoryApertureLoader.tsx`, `chair3d/`) confirmed removed.

- [ ] **Step 2: Rewrite `tests/e2e/showcase.spec.ts`**
  Cover:
  - Intro auto-play + `Skip intro` + replay from footer.
  - Navbar hide on scroll down / show on scroll up + stays visible when focused or mega-menu open + mega-menu hover/keyboard navigation to `?range=`.
  - Home page 6 sections render cleanly, empty-to-furnished horizontal wipe updates `clip-path` on scroll, Category accordion Pause/Play toggles, 0-100 journey counter progresses on scroll.
  - Products page filter drawer & `2`/`3`/`4` view toggle; all 5 category landings + legacy redirects (`/showcase/categories/outdoor-chairs` -> `/showcase/categories/outdoor?range=outdoor-chairs`).
  - Product card hover photo swap (`lifestyleImage`), PDP `PRODUCT`/`FABRIC` toggle, swatch matrix switch, `Request a Sample`, sticky `ADD TO CART` updates Cart drawer with `localStorage` persistence.
  - Login mock sign-in updates Account sheet and persists across reload; Sign out clears it.
  - Reduced motion (`emulateMedia({ reducedMotion: 'reduce' })`) ensures intro skips and hero/sections render visible with `opacity: 1`.
  - Endless loop shell has `aria-hidden="true"` and `inert` clone and wraps cleanly.

- [ ] **Step 3: Run full verification pipeline**
  Run:
  ```bash
  npx prisma validate
  npm test
  npx tsc --noEmit
  npm run build
  ```
  Expected: ALL pass with 0 errors.

- [ ] **Step 4: Run Playwright showcase E2E suite & inspect live browser pages**
  Run: `npx playwright test tests/e2e/showcase.spec.ts`
  Start/verify local server and confirm desktop + mobile visual quality across Home, mega-menu, Products, Category, PDP, About, and Login (checking console errors = 0, broken images = 0).

- [ ] **Step 5: Commit**
  ```bash
  git add tests/showcase-landing.test.js tests/showcase-d2c-ux.test.js tests/e2e/showcase.spec.ts
  git commit -m "test(showcase): rewrite unit and E2E tests for D2C storefront contract"
  ```

---

## Self-Review Check

- **Spec coverage:** Intro 7 beats (Task 6), `#fbf7ef` + Geist + zero orange controls (Task 2), hide/show Lujo navbar + exact links + mega-menu ranges + origin expansion (Task 5), 5 categories + legacy redirects (Task 3 + Task 8), empty-to-furnished horizontal wipe hero (Task 7), auto-expanding category strip with Pause/Play (Task 7), outdoor rigidity/liveliness (Task 7), bestsellers (Task 7), customization flex (Task 7), 0-100 scroll/morph journey (Task 7), footer + replay intro (Task 5), endless looping pages with inert clone (Task 4 + Tasks 7-8), `PriceShimmer` strictly on card/PDP/sticky bar/cart (Task 4 + Task 6 + Task 8), `CipherText` & `CountUpNumber` (Task 4), hover product-to-in-use photo swap (Task 6), About & Login (Task 8), `d2cCatalogEnrichment.ts` keeping `catalogInventory.generated.ts` untouched (Task 3), clean-slate `2B` removal + rewritten tests (Task 4 + Task 9).
- **Zero gaps, zero invented unbacked files, consistent interfaces across all tasks.**
- **Review Focus lines pinned:** cooldown/lock (Task 2 + Task 4), `aria-hidden` + `inert` (Task 4 + Task 9), catalog enrichment completeness (Task 3), reduced-motion visibility (Task 9), navbar focus-within visibility (Task 2 + Task 9).
