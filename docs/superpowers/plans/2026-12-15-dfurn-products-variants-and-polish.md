# D'furn D2C Products Page, Color Variants & Complete Features Plan

> **Execution Status:** Completed. **User Scope Amendment:** During execution, the user specified *"only do the EN | HI footer nothing else"*, so `ConsultationModal.tsx`, `localStorage` persistence, the Quote Request checkout form, and `src/middleware.ts` tightening were intentionally excluded from implementation while keeping shared `ShowcaseContext` state, live variant image switching, `/showcase/products`, `/showcase/products/[id]`, parallax + Info Pop-Up cards, mobile nav/search + rigidity fixes, and sectioned phone-crisp screenshots.

**Goal:** Add the full `/showcase/products` catalog page and `/showcase/products/[id]` Product Detail & Specs page in the exact D'furn architectural format, add 3D hover parallax + floating info pop-ups on product photos, generate real studio color-variant images for every swatch so product photos change color live, fix the `/showcase` mobile layout issues, and complete all remaining interactive features (Consultation modal, Quote Bag checkout request + `localStorage` persistence, `EN | HI` translation, and mobile search/nav).

**Architecture:** Extract a shared `ShowcaseShell` (persistent Quote Bag context + `ShowcaseNavbar` with mobile drawer + `CustomCursor` + `ConsultationModal` + `FloatingFooterSection` with `EN | HI` dictionary) so `/showcase`, `/showcase/products`, and `/showcase/products/[id]` share state seamlessly. Enhance `ShowcaseProduct` in `showcaseData.ts` so every `ProductSwatch` carries its own `image` path (`/showcase/variants/*.png`) plus `specs` (`dimensions`, `frame`, `cushion`, `weatherRating`, `leadTime`, `warranty`) powering the hover Info Pop-Up and the `/showcase/products/[id]` technical sheet.

**Tech Stack:** Next.js 16.5 (`next/image`, App Router dynamic route `/showcase/products/[id]`), React 19, Tailwind CSS v4, Lucide React, Node.js `node:test`, Playwright E2E (`@playwright/test`).

**Spec & Visual Audit Findings:**
- Mobile audit (`390×844` `mob_p0..p2.png`) revealed 3 visual issues to fix:
  1. Ultra-tall `2880×7000+` full-page PNGs become blurry when compressed by phone viewers/WhatsApp -> export sectioned 16:9 desktop + `390×844` mobile screenshots for boss review.
  2. `RigidityMacroSection` headline `"High-grade outdoor rigidity."` overlaps the terracotta cushion on `390px` mobile -> shift focal crop to `object-[78%_center] sm:object-center` and add a subtle mobile top-left light gradient scrim.
  3. Product cutouts (`prod-*.png`) show faint rectangular cream boxes against `#EFECE6` -> apply `mix-blend-multiply` and enlarge thumbnail fill (`h-56`, `max-h-48`) + generate clean white-backdrop variants.

## Global Constraints

- Route isolation: Keep `/` (`/login` ERP) and `/api/*` untouched; add `/showcase/products` and `/showcase/products/[id]` under the existing `/showcase` public allowlist (`pathname === '/showcase' || pathname.startsWith('/showcase/')` in `src/middleware.ts`).
- Performance & Accessibility: Parallax hover runs via `requestAnimationFrame` on CSS `transform` only on `(pointer: fine)` + `(prefers-reduced-motion: no-preference)`; mobile & keyboard focus reveal the Info Pop-Up cleanly without hover traps.
- Zero broken images: Every swatch `image` path in `showcaseData.ts` must exist in `public/showcase/` and be verified by `tests/showcase-landing.test.js`.

## Review Focus

- **Live color switching across all views:** Selecting a swatch in `HomeProductsSection`, `/showcase/products`, `CustomizeModal`, or `/showcase/products/[id]` must immediately swap the displayed product image `src` to that swatch's generated variant image and persist that selection when adding to the Quote Bag.
- **Parallax & Info Pop-Up usability:** Hovering a product card smoothly tilts/lifts the image and reveals the floating info pop-up (`dimensions`, `materials`, `leadTime`, `View Specs ->`), while keyboard focus (`:focus-within`) or mobile tap still allows opening details without needing mouse hover.
- **Persistent Quote Bag & Working Request Quote:** Items added on `/showcase` remain in the Bag when navigating to `/showcase/products` or `/showcase/products/[id]`, and submitting the Quote Request validates fields and generates a confirmation ID.
- **Mobile 390px clarity:** Mobile navbar menu + search work cleanly at `390×844`, `RigidityMacroSection` headline has high contrast above/beside the cushion, and zero horizontal overflow occurs on all three routes (`/showcase`, `/showcase/products`, `/showcase/products/[id]`).
- **Strict middleware tightening:** `src/middleware.ts` checks `pathname === '/showcase' || pathname.startsWith('/showcase/')` so unrelated paths like `/showcase-admin` remain protected.

---

### Task 1: Generate Real Color-Variant Product Images & Expand `showcaseData.ts`

**Files:**
- Create: `public/showcase/variants/olive-sofa-linen.png`
- Create: `public/showcase/variants/olive-sofa-terracotta.png`
- Create: `public/showcase/variants/olive-sofa-charcoal.png`
- Create: `public/showcase/variants/daybed-sandstone.png`
- Create: `public/showcase/variants/daybed-sage.png`
- Create: `public/showcase/variants/daybed-slate.png`
- Create: `public/showcase/variants/chair-forest.png`
- Create: `public/showcase/variants/chair-espresso.png`
- Create: `public/showcase/variants/table-walnut.png`
- Modify: `src/components/showcase/showcaseData.ts`
- Modify: `src/middleware.ts:26`
- Modify: `tests/showcase-landing.test.js`

**Interfaces:**
- Produces:
  - `ProductSwatch`: `{ name: string; hex: string; image: string }`
  - `ShowcaseProduct`: adds `tagline`, `leadTime`, `warranty`, `weatherRating`, `highlights: string[]`, `specs: Array<{ label: string; value: string }>`
  - `EN_HI_COPY`: localized UI strings for `'EN' | 'HI'` toggle.

- [ ] **Step 1: Update `tests/showcase-landing.test.js` with failing checks**
  Assert tighter `/showcase` middleware check (`pathname === '/showcase' || pathname.startsWith('/showcase/')`), every `ProductSwatch` defines an `image` under `/showcase/` that exists on disk, and `ShowcaseProduct` includes `specs`, `leadTime`, and `warranty`.
- [ ] **Step 2: Run `node --test tests/showcase-landing.test.js` to confirm RED**
- [ ] **Step 3: Generate the 9 studio color-variant images via `image-generator` and stage into `public/showcase/variants/`**
  Keep identical geometry, camera angle, and clean pure-white studio backdrop (`#FFFFFF` so `mix-blend-multiply` melts cleanly on `#EFECE6` cards) for all 9 variants (`Oatmeal Linen`, `Warm Terracotta`, `Charcoal Weave` sofa; `Sandstone + Graphite`, `Sage Outdoor Weave`, `Slate Grey` daybed; `Forest Rope + Cream`, `Espresso Wicker` chair; `Smoked Walnut + Matte Black` table).
- [ ] **Step 4: Update `showcaseData.ts` and tighten `src/middleware.ts`**
- [ ] **Step 5: Run `node --test tests/showcase-landing.test.js` and `npx tsc --noEmit` -> PASS; commit**

---

### Task 2: Build Shared `ShowcaseContext`, Navbar (Mobile Menu + Search), `ConsultationModal`, and `ShowcaseProductCard` (Parallax + Info Pop-Up)

**Files:**
- Create: `src/components/showcase/ShowcaseContext.tsx`
- Create: `src/components/showcase/ShowcaseNavbar.tsx`
- Create: `src/components/showcase/ConsultationModal.tsx`
- Create: `src/components/showcase/ShowcaseProductCard.tsx`
- Modify: `src/components/showcase/HomeProductsSection.tsx`
- Modify: `src/components/showcase/FloatingFooterSection.tsx`
- Modify: `src/components/showcase/RigidityMacroSection.tsx`
- Modify: `src/components/showcase/HeroSection.tsx`
- Modify: `src/components/showcase/ShowcaseClient.tsx`

**Interfaces:**
- Produces:
  - `ShowcaseProvider` / `useShowcase()` (`bagItems`, `addToBag`, `removeFromBag`, `clearBag`, `selectedSwatches`, `selectSwatch`, `language`, `setLanguage`, `openCustomize`, `openConsult`, `openBag`) persisted in `localStorage`.
  - `ShowcaseProductCard({ product })` with 3D mouse-move parallax (`requestAnimationFrame`), floating Info Pop-Up (`dimensions`, `materials`, `leadTime`, `"Full Specs ->"` link to `/showcase/products/${product.id}`), live image swap when clicking swatches (`mix-blend-multiply`), `Customize` button, and instant Bag button.

- [ ] **Step 1: Add failing unit tests for `ShowcaseProductCard` parallax/info-popup, `ConsultationModal`, `ShowcaseContext` `localStorage`, and `FloatingFooterSection` `EN | HI` dictionary**
- [ ] **Step 2: Watch tests fail (RED)**
- [ ] **Step 3: Implement `ShowcaseContext.tsx`, `ShowcaseNavbar.tsx` (desktop + mobile slide-down menu & search + `/showcase/products` link), `ConsultationModal.tsx`, and `ShowcaseProductCard.tsx`**
- [ ] **Step 4: Refactor `HomeProductsSection.tsx` to use `ShowcaseProductCard`, fix `RigidityMacroSection.tsx` mobile crop (`object-[78%_center] sm:object-center`) + scrim, wire `FloatingFooterSection.tsx` `EN | HI` translations + Consultation/Contact modal links, and add Quote Request form inside `QuoteBagDrawer`**
- [ ] **Step 5: Run tests + `tsc --noEmit` + `eslint` -> PASS; commit**

---

### Task 3: Create `/showcase/products` Catalog Page & `/showcase/products/[id]` Editorial Detail / Configurator Page

**Files:**
- Create: `src/components/showcase/ProductsCatalogClient.tsx`
- Create: `src/app/showcase/products/page.tsx`
- Create: `src/components/showcase/ProductDetailClient.tsx`
- Create: `src/app/showcase/products/[id]/page.tsx`
- Modify: `src/app/showcase/layout.tsx` (wrap `/showcase/*` routes cleanly in `ShowcaseProvider` + `CustomCursor` + global `QuoteBagDrawer` + `CustomizeModal` + `ConsultationModal` so navigation across pages preserves Bag & cursor!)
- Modify: `src/components/showcase/HomeProductsSection.tsx` (`See full collection ->` points to `/showcase/products`)

**Interfaces:**
- Produces:
  - `/showcase/products` route with category filter pills (`All`, `Living`, `Outdoor`), search bar, sort selector (`Featured`, `Price: Low to High`, `Price: High to Low`), and grid of `ShowcaseProductCard`s (parallax hover + info pop-up + live color swap).
  - `/showcase/products/[id]` route (Ditre Italia + Oakywood style PDP): interactive color/finish switcher with large studio image + subtle 3D drag/tilt inspect mode, hairline Technical Specifications table, rigidity/construction highlights, related Shop-the-Look pieces, and `Add to Quote Bag` + `Book Free Design`.

- [ ] **Step 1: Add failing tests for `/showcase/products`, `/showcase/products/[id]`, and `src/app/showcase/layout.tsx`**
- [ ] **Step 2: Watch tests fail (RED)**
- [ ] **Step 3: Implement `src/app/showcase/layout.tsx`, `ProductsCatalogClient.tsx`, `src/app/showcase/products/page.tsx`, `ProductDetailClient.tsx`, and `src/app/showcase/products/[id]/page.tsx`**
- [ ] **Step 4: Run `node --test tests/showcase-landing.test.js`, `npx eslint src/components/showcase src/app/showcase`, `npm run verify`, `npm run build` -> PASS; commit**

---

### Task 4: Comprehensive E2E Verification + Restart Port 3020 + Export Phone-Crisp Boss Review Slides

**Files:**
- Modify: `tests/e2e/showcase.spec.ts`
- Create (in artifact dir): crisp sectioned review PNGs (`slide_1_hero.png`, `slide_2_products_hover.png`, `slide_3_rigidity.png`, `slide_4_shoplook.png`, `slide_5_footer.png`, `slide_6_products_page.png`, `slide_7_pdp.png`, `slide_8_mobile_390.png`) so every screen is crystal-sharp on mobile phones without WhatsApp ultra-tall downscaling blur!

- [ ] **Step 1: Expand `tests/e2e/showcase.spec.ts` to test `/showcase/products` filters + parallax info pop-up, live color-variant `<img>` src swap on swatch click, `/showcase/products/olive-sofa` PDP + specs table, persistent Quote Bag across navigation, Consultation modal submission, and `390×844` mobile nav/search/rigidity layout**
- [ ] **Step 2: Restart `next start -p 3020` and run `npx playwright test tests/e2e/showcase.spec.ts` against `http://127.0.0.1:3020` -> PASS**
- [ ] **Step 3: Capture the crisp phone-friendly sectioned review screenshots, inspect them with `read_file`, and share paths + live URLs**
