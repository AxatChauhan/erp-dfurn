# D'furn D2C Showcase (`/showcase`) UX, Motion & Visual Craft Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the 39 visible UX, motion, micro-interaction, and modern CSS craft principles from the four analyzed design reels across the D'furn D2C showcase (`/showcase`, `/showcase/products`, `/showcase/products/[id]`), including a complete client-side Quote & Swatch Request drawer flow (no `/api/enquiries` backend calls).

**Architecture:** Upgrade shared showcase CSS tokens (`OKLCH`, alpha borders, concentric radii, masked edges, `100dvh`, dark surface depth) and reusable micro-interaction primitives (`MorphIcon`, `PulseAddButton`, `useAnimatedPresence`), add pure tested utilities for typo-tolerant search, Indian GST quote pricing, and recently-viewed persistence (`showcaseStorage.ts`), and integrate a 2-step client-side Quote Bag + Quote/Swatch Request drawer with inline validation, smart defaults, and Indian city/pincode autocomplete.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, Lucide React, Node native test runner (`node:test`), Playwright.

---

## Global Constraints

- **No em dashes (`\u2014` / `—`)** anywhere in user-facing UI text, placeholders, or toasts; use middle dot `·` or en dash `–`.
- **Locked palette & active states:** Active/selected tabs, chips, and pill toggles use Black (`#000000` / `#1c1b19`); `#FF7700` reserved for primary CTAs and brand accents; `#27AE60` for completed/confirmed states.
- **Indian currency & GST:** Format all prices in `₹` (`en-IN`), compute `Subtotal -> Delivery Estimate -> 18% GST -> Estimated Grand Total`.
- **No `localStorage` inside `ShowcaseContext.tsx`** (existing test invariant in `tests/showcase-landing.test.js`); isolate browser storage in `src/components/showcase/showcaseStorage.ts`.
- **Zero `/api/enquiries` mutations:** Quote & Swatch Request operates purely client-side with copy-summary / WhatsApp handoff.
- **1280x720 desktop viewport budget:** Keep each `/showcase` home section (`#sec-hero`, `#sec-products`, `#sec-rigidity`, `#sec-shop-look`, `#sec-footer`) `<= 720px` tall on initial load (`recentlyViewed` renders empty on fresh session).
- **Preserve all existing test hooks/selectors** (`data-testid`, `aria-label`, `preload` on `next/image`, `Escape` handlers).

## Review Focus

- **Typo & multi-word search edge cases:** Empty/whitespace queries, 1-2 char queries (must not over-match via fuzzy edit distance), and typos like `"sneekers"` / `"soffa"` / `"outdor"` must return relevant matches ranked below exact matches.
- **Quote pricing & quantity edge cases:** Empty bag (`0` total), quantity `0` removal, decimal rounding on 18% GST, and free delivery threshold (`>= ₹50,000`).
- **Animated unmount accessibility:** Modals and drawers using exit transitions (`~175ms`) must still close on `Escape` and backdrop click, restore focus cleanly, and skip delay under `prefers-reduced-motion: reduce`.
- **Mobile 390px overflow & sticky bar overlap:** Sticky mobile PDP CTA bar and horizontal masked rails must never introduce `scrollWidth > innerWidth` or obscure footer inputs.
- **Restricted storage environments:** `showcaseStorage.ts` must gracefully handle `SecurityError` / unavailable `localStorage` without crashing SSR or private browsing.

---

### Task 1: Pure Utilities — Forgiving Search, Quote Pricing, City Autocomplete & Recently Viewed Storage

**Files:**
- Create: `src/components/showcase/quotePricing.ts`
- Create: `src/components/showcase/showcaseStorage.ts`
- Modify: `src/components/showcase/showcaseData.ts:709-722`
- Test: `tests/showcase-d2c-ux.test.js`

**Interfaces:**
- Produces `filterShowcaseProducts(products: ShowcaseProduct[], query: string): ShowcaseProduct[]` (ranked exact + fuzzy/synonym match)
- Produces `computeQuoteBreakdown(items: QuoteLineInput[]): QuotePriceBreakdown`
- Produces `INDIA_CITY_SUGGESTIONS`, `suggestLocations(query: string): LocationSuggestion[]`, `validateQuoteField(field, value)`
- Produces `loadRecentlyViewedIds(): string[]`, `recordRecentlyViewedId(id: string): string[]`

- [ ] **Step 1: Write failing unit tests in `tests/showcase-d2c-ux.test.js`** covering typo-tolerant `filterShowcaseProducts`, `computeQuoteBreakdown` (subtotal, delivery threshold at `₹50,000`, 18% GST), `suggestLocations`, `validateQuoteField`, and `showcaseStorage` graceful fallback.
- [ ] **Step 2: Run `node --test tests/showcase-d2c-ux.test.js`** to verify failure before implementation.
- [ ] **Step 3: Implement `quotePricing.ts`, `showcaseStorage.ts`, and upgrade `filterShowcaseProducts` in `showcaseData.ts`** (supporting synonym aliases + bounded edit-distance matching for tokens `>= 4` chars, ranking exact matches first).
- [ ] **Step 4: Run `node --test tests/showcase-d2c-ux.test.js tests/showcase-landing.test.js`** and verify all pass.

---

### Task 2: CSS Tokens, Concentric Radii, OKLCH Gradients, Masked Edges & Motion Primitives

**Files:**
- Modify: `src/components/showcase/showcaseEffects.css`
- Modify: `src/components/showcase/StageCraftOverlay.css:102-115`
- Create: `src/components/showcase/ShowcaseMicroUI.tsx`
- Test: `tests/showcase-d2c-ux.test.js`

**Interfaces:**
- Consumes CSS classes `.df-mask-x`, `.df-stagger-item`, `.df-pulse-confirm`, `.df-dialog-enter/exit`, `.df-drawer-enter/exit`, `.df-dark-surface`
- Produces `MorphIcon`, `PulseConfirmButton`, `useAnimatedPresence(open: boolean, exitMs?: number)`

- [ ] **Step 1: Update `showcaseEffects.css`** with OKLCH color tokens (plus hex fallbacks), `in oklch` warm stone/overlay gradients, alpha borders (`rgb(28 27 25 / 0.12)` and `0.06`), `.df-mask-x` horizontal edge mask, `.df-stagger-item` cascade animation, `.df-pulse-confirm` ring pulse, `250ms` enter / `175ms` faster exit animations from `scale(0.95)` (crisp ease-out, zero bounce), and `prefers-reduced-motion: reduce` overrides.
- [ ] **Step 2: Update `StageCraftOverlay.css`** so `.sco-node` starts at `scale: 0.95` instead of `0.92`.
- [ ] **Step 3: Create `ShowcaseMicroUI.tsx`** with `MorphIcon` (`filter: blur(4px)` crossfade), `PulseConfirmButton` (draws check + pulses on click), and `useAnimatedPresence` (keeps dialog/drawer mounted for `175ms` exit).
- [ ] **Step 4: Run `node --test tests/showcase-landing.test.js tests/showcase-d2c-ux.test.js`** to verify CSS/component contracts.

---

### Task 3: Apply Craft, Motion, Fitts's/Hick's/Doherty & Recents Across Showcase Components

**Files:**
- Modify: `src/components/showcase/ShowcaseProductCard.tsx`
- Modify: `src/components/showcase/CustomizeModal.tsx`
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`
- Modify: `src/components/showcase/HeroSection.tsx`
- Modify: `src/components/showcase/HomeProductsSection.tsx`
- Modify: `src/components/showcase/ShopTheLookSection.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/ShowcaseClient.tsx`
- Modify: `src/components/showcase/FloatingFooterSection.tsx`

- [ ] **Step 1: Upgrade `ShowcaseProductCard.tsx`** — concentric radii (`rounded-[22px]` outer, `mx-3` -> `rounded-[10px]` inner stage & meta), `w-7 h-7` swatch hit targets (Fitts's Law) with hover image prefetch (Doherty `< 400ms`), matched `strokeWidth={1.6}` icons, and `PulseConfirmButton` / `MorphIcon` (`Add` label + check pulse on bag add).
- [ ] **Step 2: Upgrade `CustomizeModal.tsx`** — `useAnimatedPresence` (`250ms` enter from `0.95`, `175ms` exit), concentric `rounded-[24px]`/`rounded-[10px]` geometry, `MorphIcon` confirmation, and `strokeWidth={1.6}`.
- [ ] **Step 3: Upgrade `HeroSection.tsx` & `ShowcaseNavbar.tsx`** — `100dvh` mobile-safe height on Hero, concentric look switcher radii (`rounded-[14px]` / `rounded-[8px]`), stepped dark HUD surfaces, `MorphIcon` on `Play`/`Pause` and `Menu`/`X`, and `250ms`/`175ms` animated mobile nav drawer.
- [ ] **Step 4: Upgrade `ShopTheLookSection.tsx`, `HomeProductsSection.tsx`, & `FloatingFooterSection.tsx`** — `mix-blend-multiply` on Shop-the-Look PNG thumbnails, staggered product grid entrance, inline email validation feedback on newsletter form, and `strokeWidth={1.6}`.
- [ ] **Step 5: Upgrade `ProductsCatalogClient.tsx` & `ProductDetailClient.tsx`** — `useDeferredValue(searchQuery)` (Doherty `< 400ms`), masked horizontal `.df-mask-x` collection chip strip (Hick's Law visual grouping), Recently Viewed strip (recorded on PDP/Customize), upfront GST + shipping summary on PDP, and mobile-only sticky bottom CTA bar (`lg:hidden`) with `pb-[env(safe-area-inset-bottom)]`.

---

### Task 4: Client-Side Quote Bag + Quote & Swatch Request Drawer Flow

**Files:**
- Create: `src/components/showcase/QuoteBagDrawer.tsx`
- Modify: `src/components/showcase/ShowcaseContext.tsx`

- [ ] **Step 1: Update `ShowcaseContext.tsx`** — add `quantity` support (`BagEntry` with `quantity: number`, `updateBagQuantity`, `clearBag`), `bagDrawerMode` (`'bag' | 'request'`), and `openConsultModal` (opens drawer directly into `'request'` mode if bag empty or `'bag'`/`'request'` seamlessly) without adding `localStorage` to `ShowcaseContext.tsx`.
- [ ] **Step 2: Create `QuoteBagDrawer.tsx`** — `100dvh` full-height right drawer with `250ms` enter / `175ms` exit, 2-step flow:
  - **Step 1 (`Quote Bag`):** Thumbnail (`mix-blend-multiply`), swatch dot, `- / +` quantity stepper, remove button, and **Upfront Price Breakdown** (Subtotal, Estimated Delivery, 18% GST, Estimated Total in `₹`).
  - **Step 2 (`Quote & Swatch Request`):** Smart defaults (`Residential B2C` / `Trade B2B` black active pill toggle, `Include Free Swatch Kit` toggle ON), real-time inline validation (`Name`, `Phone`, `Email`, `Pincode/City`, `Street Address`), city/pincode autocomplete dropdown (`suggestLocations`), and local confirmation screen (`DF-WEB-XXXXXX`) with one-click Copy Summary & WhatsApp handoff.

---

### Task 5: Verification Gate & Compliance Audit

**Files:**
- Update: `tests/showcase-d2c-ux.test.js`
- Verify: `tests/showcase-landing.test.js`

- [ ] **Step 1: Run `node --test tests/showcase-landing.test.js tests/showcase-d2c-ux.test.js`** and confirm 100% pass.
- [ ] **Step 2: Run `npx tsc --noEmit`** and confirm 0 TypeScript errors.
- [ ] **Step 3: Run `npm run build`** and confirm clean Next.js production build.
- [ ] **Step 4: Run `dfurn-auditor` checks** (grep for em dashes `\u2014`, check active state colors, Indian currency formatting, and diff hygiene) and run Playwright E2E `npx playwright test tests/e2e/showcase.spec.ts` if local dev/test server can run.
