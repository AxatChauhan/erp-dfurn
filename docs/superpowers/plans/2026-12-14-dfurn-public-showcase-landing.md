# D'furn Public Showcase Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the public-facing D'furn furniture showcase landing page at `/showcase` inside the Next.js 16 app using the approved composite Hero, Oakywood-style Home Product Grid, Outdoor Rigidity Macro Hotspots, Dual "Shop the Look" (Outdoor Patio + Living Room) scenes with floating product links, and the elevated floating white Footer with scroll-triggered slide-up animation.

**Architecture:** Place all modular data/types (`src/components/showcase/showcaseData.ts`), section UI components (`HeroSection`, `HomeProductsSection`, `RigidityMacroSection`, `ShopTheLookSection`, `FloatingFooterSection`, `CustomizeModal`), and the `/showcase` App Router page (`src/app/showcase/page.tsx`) in an isolated public route group while keeping ERP routes (`/`, `/login`, `/dashboard`) untouched. Stage the 4 generated scene visuals and 4 prioritized product cutouts under `public/showcase/` and expose `/showcase` via `src/middleware.ts`'s public route allowlist.

**Tech Stack:** Next.js 16.5 (`next/image` with `preload`, App Router), React 19, Tailwind CSS v4, Lucide React, Node.js native test runner (`node --test`), Playwright E2E (`@playwright/test`).

**Spec:** [dfurn-landing-design-plan.md](file:///C:/Users/DELL/.gemini/antigravity/brain/e5bcd74c-6a30-4ff4-82c5-1865d413b45f/dfurn-landing-design-plan.md) & [dfurn-landing-plan-and-preview.html](file:///C:/Users/DELL/.gemini/antigravity/brain/e5bcd74c-6a30-4ff4-82c5-1865d413b45f/dfurn-landing-plan-and-preview.html)

## Global Constraints

- Route isolation: Do NOT alter `/` (`src/app/page.tsx`) or `/login` behavior; `/showcase` must be publicly accessible without auth and `/api/*` auth guards must remain intact.
- Brand palette: Warm Alabaster/Moonshell (`#FAF8F5` / `#F4F3ED`), Active Black (`#000000`), Deep Graphite (`#333333`), Clean White (`#FFFFFF`), Brand Orange (`#FF7700`), Warm Bronze (`#C27848`) for two-tone rigidity accent.
- Next.js 16 Image rules: Use `next/image` with `quality={80}` (matching `next.config.ts` `qualities: [75, 80, 85]`) and `preload` (not deprecated `priority`) on the above-the-fold Hero image.
- Responsive & Zero CLS: All image containers must define explicit aspect ratios or heights (`overflow-x-hidden`), and interactive hotspot cards must stay readable on mobile (`< 640px`) without horizontal overflow.
- Frontend-only prototype scope: Use static typed showcase catalog data (`showcaseData.ts`) — do not wire Prisma/DB checkout mutations yet.

## Review Focus

- **Public access without breaking ERP auth:** Unauthenticated requests to `/showcase` must return `200` (not redirect to `/login`), while `/clients` and `/api/products/*` must still redirect/401 as before.
- **Mobile viewport hotspot/popover clipping:** On `390px` mobile screens, floating `"Shop the look"` product popover cards positioned at percentage coordinates must not overflow past the right edge of the container (`max-w-[calc(100%-1.5rem)]` or mobile-safe clamping).
- **Reduced motion & scroll footer reveal:** When `prefers-reduced-motion: reduce` is enabled or `IntersectionObserver` is unavailable, the floating white footer card must render visible (`opacity: 1`, `translateY(0)`) instead of staying hidden off-screen.
- **Keyboard & screen-reader accessibility:** Hotspot dots, swatch circles, `Customize` modal (`Escape` close), and look switcher arrows must be native `<button>` elements with `aria-label` / `aria-pressed` attributes.
- **Static asset integrity:** Every `/showcase/*.jpg` and `/showcase/*.png` referenced by `showcaseData.ts` must exist in `public/showcase/` with matching filenames.

---

### Task 1: Stage Visual Assets & Whitelist `/showcase` Public Route

**Files:**
- Create: `public/showcase/hero-showcase.jpg`
- Create: `public/showcase/rigidity-macro.jpg`
- Create: `public/showcase/shop-look-outdoor.jpg`
- Create: `public/showcase/shop-look-living.jpg`
- Create: `public/showcase/prod-olive-sofa.png`
- Create: `public/showcase/prod-terracotta-daybed.png`
- Create: `public/showcase/prod-woven-chair.png`
- Create: `public/showcase/prod-round-table.png`
- Modify: `src/middleware.ts:13-34`
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Produces: Static assets under `/showcase/*` and public middleware pass-through for `/showcase`.

- [ ] **Step 1: Write the failing route & asset contract test**

```js
// tests/showcase-landing.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('middleware allows /showcase publicly without weakening /api guards', () => {
  const mw = fs.readFileSync(path.join(ROOT, 'src/middleware.ts'), 'utf8');
  assert.match(mw, /pathname\.startsWith\(['"]\/showcase['"]\)/);
  assert.match(mw, /if\s*\(pathname\.startsWith\(['"]\/api\/['"]\)\)/);
});

test('all showcase image assets exist in public/showcase', () => {
  const required = [
    'hero-showcase.jpg',
    'rigidity-macro.jpg',
    'shop-look-outdoor.jpg',
    'shop-look-living.jpg',
    'prod-olive-sofa.png',
    'prod-terracotta-daybed.png',
    'prod-woven-chair.png',
    'prod-round-table.png',
  ];
  for (const file of required) {
    assert.equal(fs.existsSync(path.join(ROOT, 'public/showcase', file)), true, `Missing ${file}`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL on missing `/showcase` middleware check and missing `public/showcase/*` files.

- [ ] **Step 3: Copy generated & prioritized assets into `public/showcase/` and add `pathname.startsWith('/showcase')` to `src/middleware.ts`**

Copy the 4 generated scene JPGs (`hero_showcase.jpg`, `rigidity_macro.jpg`, `shop_look_outdoor.jpg`, `shop_look_living.jpg`) and 4 product PNGs (`prod_olive_sofa.png`, `prod_terracotta_daybed.png`, `prod_woven_chair.png`, `prod_round_table.png`) from the artifact `assets/` folder into `public/showcase/` with kebab-case names, and add `pathname.startsWith('/showcase') ||` into the public allowlist in `src/middleware.ts:13-34`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/showcase-landing.test.js`
Expected: PASS (2/2 tests).

- [ ] **Step 5: Commit**

```bash
git add public/showcase src/middleware.ts tests/showcase-landing.test.js
git commit -m "feat(showcase): stage showcase assets and allowlist /showcase route"
```

---

### Task 2: Create Showcase Data Contract & Interactive `CustomizeModal` + `QuoteBagDrawer`

**Files:**
- Create: `src/components/showcase/showcaseData.ts`
- Create: `src/components/showcase/CustomizeModal.tsx`
- Test: `tests/showcase-landing.test.js` (append data integrity assertions)

**Interfaces:**
- Consumes: `public/showcase/*` static paths.
- Produces:
  - `ShowcaseProduct`, `RigidityPoint`, `ShopLookScene`, `HeroEnvironment` types and `SHOWCASE_PRODUCTS`, `RIGIDITY_POINTS`, `SHOP_LOOK_SCENES`, `HERO_ENVIRONMENTS` exports from `src/components/showcase/showcaseData.ts`.
  - `CustomizeModal({ product, selectedSwatchIndex, onSelectSwatch, onAddToBag, onClose }: CustomizeModalProps)` in `src/components/showcase/CustomizeModal.tsx`.

- [ ] **Step 1: Add data integrity test to `tests/showcase-landing.test.js`**

Verify `src/components/showcase/showcaseData.ts` references only existing `public/showcase/*` filenames, defines 4 `SHOWCASE_PRODUCTS`, 3 `RIGIDITY_POINTS`, and both `'outdoor'` and `'living'` scenes in `SHOP_LOOK_SCENES`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL (`showcaseData.ts` does not exist).

- [ ] **Step 3: Implement `src/components/showcase/showcaseData.ts` and `src/components/showcase/CustomizeModal.tsx`**

Define typed arrays matching the approved preview data (4 prioritized products with swatches, 3 outdoor rigidity points, Outdoor Patio + Living Room shop-the-look scenes with pin coordinates and floating card positions, and 3 hero environments). Implement `CustomizeModal` with `Escape` key dismissal, backdrop click close, finish swatch pills, and `Add Custom Selection to Bag`.

- [ ] **Step 4: Run test and typecheck**

Run: `node --test tests/showcase-landing.test.js` and `npx tsc --noEmit`
Expected: PASS, 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/showcase/showcaseData.ts src/components/showcase/CustomizeModal.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): add typed showcase catalog data and customize modal"
```

---

### Task 3: Build Composite `HeroSection` and Oakywood-Style `HomeProductsSection`

**Files:**
- Create: `src/components/showcase/HeroSection.tsx`
- Create: `src/components/showcase/HomeProductsSection.tsx`
- Test: `tests/showcase-landing.test.js` (append component interface checks)

**Interfaces:**
- Consumes: `HERO_ENVIRONMENTS`, `SHOWCASE_PRODUCTS`, `ShowcaseProduct` from `./showcaseData`.
- Produces:
  - `HeroSection({ bagCount, onOpenConsult, onOpenBag }: HeroSectionProps)`
  - `HomeProductsSection({ products, selectedSwatches, onSelectSwatch, onOpenCustomize, onAddToBag }: HomeProductsSectionProps)`

- [ ] **Step 1: Add assertions for Hero & HomeProductsSection props/elements in `tests/showcase-landing.test.js`**

Check `HeroSection.tsx` uses `next/image` with `preload` and renders `/logo.png`, `Book a Free Design`, and the 3-thumbnail switcher; check `HomeProductsSection.tsx` renders swatch buttons, `Customize`, and `Add to Bag` triggers.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL (component files missing).

- [ ] **Step 3: Implement `HeroSection.tsx` and `HomeProductsSection.tsx`**

- `HeroSection.tsx`: Floating glass pill navbar with links, `/logo.png` centered, Search input pill, Bag counter pill; full-bleed `Image` (`preload`, `quality={80}`); sticky right vertical promo tab; white `Shop Collection` + `#FF7700` `Book a Free Design ->` CTA; bottom-right 3-thumbnail scene switcher.
- `HomeProductsSection.tsx`: Warm sunlit diagonal shadow CSS backdrop; `Signature Living & Outdoor Essentials.` title + `Featured (3)` / `View All 4 Picks` pill toggle; 3-column grid of `#F0EFEA` cards with top-left circular swatch buttons, top-right `Customize` white pill, centered product image, bottom title + `From ₹...` + hairline-divided Bag icon button, and `See full collection ->` link below.

- [ ] **Step 4: Run test & typecheck**

Run: `node --test tests/showcase-landing.test.js` and `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/showcase/HeroSection.tsx src/components/showcase/HomeProductsSection.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): implement composite hero and home product grid"
```

---

### Task 4: Build `RigidityMacroSection`, Dual `ShopTheLookSection`, and `FloatingFooterSection`

**Files:**
- Create: `src/components/showcase/RigidityMacroSection.tsx`
- Create: `src/components/showcase/ShopTheLookSection.tsx`
- Create: `src/components/showcase/FloatingFooterSection.tsx`
- Test: `tests/showcase-landing.test.js` (append accessibility & reduced-motion checks)

**Interfaces:**
- Consumes: `RIGIDITY_POINTS`, `SHOP_LOOK_SCENES`, `ShowcaseProduct` from `./showcaseData`.
- Produces:
  - `RigidityMacroSection({ points }: { points: RigidityPoint[] })`
  - `ShopTheLookSection({ scenes, onSelectProduct }: ShopTheLookSectionProps)`
  - `FloatingFooterSection()`

- [ ] **Step 1: Add checks for hotspot ARIA buttons, mobile popover clamping, and reduced-motion footer visibility in `tests/showcase-landing.test.js`**

Assert `RigidityMacroSection` renders 3 hotspot `<button>`s; `ShopTheLookSection` switches `'outdoor'` / `'living'` and supports `showAllLinks`; `FloatingFooterSection` includes `IntersectionObserver` slide-up reveal + `motion-reduce` fallback + Replay button.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL (files missing).

- [ ] **Step 3: Implement `RigidityMacroSection.tsx`, `ShopTheLookSection.tsx`, and `FloatingFooterSection.tsx`**

- `RigidityMacroSection.tsx`: `/showcase/rigidity-macro.jpg` with top-left two-tone `High-grade / outdoor rigidity.` headline, 3 pulsing hotspot buttons (`41%,64%`, `71%,72%`, `66%,38%`), and interactive engineering detail card.
- `ShopTheLookSection.tsx`: `Shop the look` header, `01 Outdoor Patio Look` / `02 Living Room Look` pill tabs, `Show All Product Links` toggle, prev/next circle arrows, interactive scene stage with pulsing dots + floating white product popover links positioned above each piece (clamped safely on mobile), and 3-card quick strip below.
- `FloatingFooterSection.tsx`: Pinned/full-bleed `/showcase/shop-look-living.jpg` backdrop, `IntersectionObserver` scroll-triggered slide-up card (`translateY(115px)` -> `0`, `850ms cubic-bezier(0.22, 1, 0.36, 1)` + `motion-reduce:translate-y-0 motion-reduce:opacity-100`), Replay button, top 3-column row (`d'furn.` hours/WhatsApp/EN|HI, geometric emblem SVG, `Your space. Reinvented.`), bottom 2 link columns + payment badges + `Let's Keep in Touch` newsletter form.

- [ ] **Step 4: Run test & typecheck**

Run: `node --test tests/showcase-landing.test.js` and `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/showcase/RigidityMacroSection.tsx src/components/showcase/ShopTheLookSection.tsx src/components/showcase/FloatingFooterSection.tsx tests/showcase-landing.test.js
git commit -m "feat(showcase): implement rigidity macro, dual shop-the-look, and animated footer"
```

---

### Task 5: Assemble `/showcase` Page, Playwright E2E Verification & Production Build Check

**Files:**
- Create: `src/components/showcase/ShowcaseClient.tsx`
- Create: `src/app/showcase/page.tsx`
- Create: `tests/e2e/showcase.spec.ts`

**Interfaces:**
- Consumes: `HeroSection`, `HomeProductsSection`, `RigidityMacroSection`, `ShopTheLookSection`, `FloatingFooterSection`, `CustomizeModal`, `SHOWCASE_PRODUCTS`, `RIGIDITY_POINTS`, `SHOP_LOOK_SCENES`.
- Produces: Public Next.js route `/showcase`.

- [ ] **Step 1: Write Playwright E2E spec `tests/e2e/showcase.spec.ts`**

Verify on desktop (`1440×900`) and tablet/mobile (`< 900px`):
1. `/showcase` loads without redirecting to `/login` and renders Hero, Signature Products, Rigidity Macro, Shop the Look, and Footer.
2. Clicking a swatch updates active finish text; clicking `Customize` opens the modal and `Add Custom Selection to Bag` increments the Hero Bag count.
3. Clicking Rigidity Point 2 updates the engineering card heading; switching Shop the Look from `01 Outdoor Patio Look` to `02 Living Room Look` swaps the scene and displays the Olive Modular Sofa popover link; scrolling to `#sec-footer` reveals `.is-visible` on the floating footer card; zero horizontal overflow (`scrollWidth <= innerWidth`).

- [ ] **Step 2: Implement `ShowcaseClient.tsx` and `src/app/showcase/page.tsx`**

Wire state (`selectedSwatches`, `bagItems`, `customizeTarget`, `consultOpen`) in `ShowcaseClient.tsx` with Sonner toast feedback and metadata in `src/app/showcase/page.tsx` (`title: "D'furn — Architectural Living & Outdoor Showcase"`).

- [ ] **Step 3: Run full verification suite**

Run:
- `node --test tests/showcase-landing.test.js`
- `npm run verify` (`prisma validate && tsc --noEmit`)
- `npm run lint`
- `npm run build`
- `npx playwright test tests/e2e/showcase.spec.ts` (against local dev/start server)

Expected: All unit tests, typecheck, lint, Next.js build, and Playwright E2E assertions PASS cleanly.

- [ ] **Step 4: Commit**

```bash
git add src/components/showcase/ShowcaseClient.tsx src/app/showcase/page.tsx tests/e2e/showcase.spec.ts
git commit -m "feat(showcase): assemble /showcase landing page and add E2E tests"
```
