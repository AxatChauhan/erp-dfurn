# D'furn D2C Storefront (`/showcase`) — Mobile-First & Multi-Screen Responsive Design Spec

**Date:** 2026-12-29  
**Scope:** Entire D2C storefront under `src/app/showcase/` (19 routes) and `src/components/showcase/` plus storefront-scoped styles in `src/components/showcase/d2cEffects.css`, `src/components/showcase/StageCraftOverlay.css`, and `src/app/globals.css`.

---

## 1. Intent & Why

The D'furn D2C storefront (`/showcase`) currently delivers a strong desktop editorial experience (`1280×720+`), but relies heavily on desktop-scale scroll tracks (~`1,440svh` total on the home page), hover-only affordances (`group-hover`), fixed `min-h-[540px]` sticky stages, `lg:`-only sticky product previews, and side-floating callout popups. On mobile viewports (especially `320px–430px` portrait and `< 500px` landscape phones) and tablets/foldables, this creates excessive vertical scroll, content clipping inside `overflow-hidden` stages, invisible hover controls, off-screen product previews during customization, and cramped touch controls.

This design makes the entire D2C store site **mobile-first and suitable for every screen size** (`320px` small phones, `375px–430px` modern phones, `< 500px` height landscape phones, `600px–900px` foldables/tablets, `1024px–1440px` laptops, and `> 1440px` desktops) while preserving the brand's architectural craft feel and keeping all existing desktop features intact.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Universal Viewport Fit (320px+):** Zero unintended horizontal page overflow (`scrollWidth <= innerWidth`) and zero clipped headings, buttons, or controls at `320px` width and short landscape heights (`>= 360px` height).
2. **Keep Intro & Strip Hero to 1 Category on Mobile:** Preserve the full `RoomWalkIntro` GSAP sequence on all screen sizes (with viewport-safe framing), and strip `RoomWipeHero` on mobile (`< 768px`) to **only one category** (the first space, `Living`), eliminating the `625svh` 5-room scroll marathon on phones.
3. **Mobile-First Ergonomics & Touch Targets:** Minimum `44×44px` hit areas on coarse pointers (`@media (pointer: coarse)`), thumb-zone sticky action bars on PDP/Cart/Checkout, safe-area inset padding (`env(safe-area-inset-*)`), `16px` (`text-base`) form inputs on `< sm` to prevent iOS Safari auto-zoom, and touch equivalents for every hover-only interaction.
4. **Live Visual Feedback During Mobile Customization:** On PDP (`/showcase/products/[id]`) and Set Detail (`/showcase/sets/[slug]`), keep the live product/set stage visible while selecting sizes, swatches, and frames on mobile.
5. **Desktop Parity Preserved:** All desktop E2E behaviors in `tests/e2e/showcase.spec.ts` (`1280×720` / `1280×800`) continue to work unchanged.

### Non-Goals
- Modifying ERP internal modules (`src/app/(dashboard)/*`), database schemas (`prisma/`), or backend pricing/order APIs.
- Removing desktop scroll choreography (`RoomWipeHero` 5-room walk, `HomeSnapController` wheel snap, `InfiniteLoopShell` desktop loopback, `CraftProofReelSection`, `BrandStoryAndSpacesSection`, `ProcessJourneySection` on `>= 1024px`).

### Anti-Goals
- **No em dashes (`—`)** in any user-facing text, labels, or empty states (use en dash `–` or middle dot `·`).
- **No `W` in dimensions** — strictly `L × B × H` (`B` = Breadth).
- **No `overflow-x: hidden` on `html`/`body` as a band-aid** for elements that exceed `100%` width; fix oversized children at the source (`min-w-0`, `max-w-full`, wrapping).
- **No `100vw`** for full-bleed sections (use `100%`, `100dvw`, or `100svw`).
- **No scroll-jacking touch gestures** on mobile/coarse-pointer devices.

---

## 3. Architectural Constraints & Breakpoint Strategy

- **Stack:** Next.js 16 App Router, React 19, Tailwind CSS v4, TypeScript 5 (`tsc --noEmit`), Playwright.
- **Viewport Units:** Use `dvh` / `svh` instead of `vh` so mobile browser chrome collapse/expand never causes layout jumps.
- **Container Queries:** Use CSS `@container` (`container-type: inline-size`) on card wrappers (`ShowcaseProductCard`, `ShowcaseSetCard`) and summary/drawer containers so components adapt to allocated column width regardless of viewport.
- **Fluid Typography:** Use `clamp(min, preferred, max)` with `rem` + `vw`/`cqi` keeping `max <= 2.5 * min` so 200% browser zoom remains accessible (WCAG 1.4.4).
- **Responsive Breakpoint Tiers (Mobile-First):**
  - **Phone / Mobile Form Factor (`< 768px` width OR `(max-height: 500px) and (pointer: coarse)` for landscape phones like `844×390`) [Builder Call]:** Compact single-category Hero (`Living`, matching `RoomWalkIntro`'s living room), mobile hamburger/accordion drawer nav, horizontal snap carousels for rooms/bestsellers, docked below-stage callouts, bottom thumb CTA bars, mobile bottom/full sheets.
  - **Base (`< 640px`, down to `320px`):** Single-column / 2-column compact grids.
  - **`sm` (`640px–767px`):** Larger phones & small foldables; 2-column product grids, wider modal sheets.
  - **`md` (`768px–1023px`, height `> 500px` or fine pointer):** Tablets & unfolded foldables; full 5-room `RoomWipeHero` returns with right-edge rail, desktop navbar links (`Products`, `Sets`, `About`) appear, 2–3 column grids.
  - **`lg` (`>= 1024px`, height `>= 620px`):** Laptops & desktops; full desktop sticky 3-column PDP, desktop scroll-scrubbed Craft/Story/Journey tracks, wheel-only `HomeSnapController`, `InfiniteLoopShell`.

---

## 4. Approaches Considered & Selected Approach

1. **Selected — Mobile-First Ergonomic Adaptation + Single-Category Mobile Hero:**  
   Keep `RoomWalkIntro` across all screens with aspect-safe focal framing; strip `RoomWipeHero` on `< 768px` to 1 category (`Living`); replace mobile vertical scroll traps (`CraftProofReel`, `BrandStory`, `ProcessJourney`, `PdpCraftPillars`) with compact tap/swipe stages below `lg` (`< 1024px`); disable mobile touch-scroll snapping and mobile infinite-loop wrap; pin a compact live preview + bottom sticky `"Add to cart"` bar on PDP mobile; adapt overlays into mobile bottom/full sheets.
2. **Rejected — Desktop Scroll Parity on All Screens:**  
   Keep `625svh` 5-room hero and `260–280svh` scroll tracks on phones and only patch CSS clipping. Rejected because the owner explicitly asked to strip the hero to one category on mobile and prioritize mobile usability.

---

## 5. Detailed Component & Route Design

### A. Global CSS, Safe Areas & Touch Foundations (`d2cEffects.css`, `globals.css`)
- Keep `viewportFit: "cover"` in `src/app/layout.tsx` and update `html` `scroll-padding-top` / `scroll-padding-bottom` so anchored focus stays clear of sticky bars and mobile bottom CTAs.
- Refine `@media (pointer: coarse)` in `d2cEffects.css`:
  - Enforce `min-block-size: 44px; min-inline-size: 44px;` on interactive controls (`button:not([data-df-compact])`, `select`, `input`, `nav a`, `[role="button"]`), and for visually compact icon buttons/swatches (like `ShowcaseProductCard` swatch dots and carousel markers), keep visual dot `14px–16px` inside a `>= 36px`–`44px` hit target button with spacing so adjacent swatches don't overlap or blow up card height.
- Add `.df-safe-top` (`padding-top: env(safe-area-inset-top, 0px)`) and strengthen `.df-safe-bottom` (`padding-bottom: max(0.75rem, env(safe-area-inset-bottom, 0px))`), plus `.df-safe-x` (`padding-inline: max(1.25rem, env(safe-area-inset-left/right, 0px))`) for edge-to-edge notched devices in landscape.
- Add CSS `@container` definitions for `.df-card-grid` (`container-type: inline-size`) so `ShowcaseProductCard` adjusts padding, title size, and action button layout (`Add` icon-only vs `Add` label) based on card width (e.g., `inline-size < 220px` in 2-column mobile density).
- Ensure `<input>`, `<select>`, `<textarea>` inside `.df-d2c-root` default to at least `font-size: 16px` on `@media (max-width: 639px)` (or via responsive classes `text-base sm:text-sm`) to prevent iOS Safari zoom-on-focus.

### B. Intro (`RoomWalkIntro.tsx`)
- **Kept on all screen sizes**, including mobile.
- **`layoutStage()` refinement:** Currently `stageW = Math.max(vw, vh * (16 / 9))` shifts horizontally with `rawLeft = vw < stageW ? vw * 0.5 - stageW * 0.34 : 0`. Audit across `320×568`, `375×812`, `412×915`, `844×390` (landscape):
  - Ensure `ENGRAVED_X_PCT` (`31.2%`) and `stageRef` zoom (`x`, `y`, `scale`) clamp safely so the engraved wall logo stays centered in `vw × vh` on narrow portrait AND short landscape screens.
  - Scale `getCenterLogoTargetWidth()` with `Math.max(132, Math.min(236, Math.min(vw * 0.48, vh * 0.5)))` so landscape phones don't render an oversized center logo.
  - Pad `.ri-hud` with `pb-[max(1.5rem,env(safe-area-inset-bottom))]` and `px-[max(1.25rem,env(safe-area-inset-left))]`, and give `d2c-skip-intro` `min-h-[44px]` on coarse pointers.
  - Keep `doorStageRef` centered cleanly even when `vw < vh` (portrait phone) so the hinged walnut double doors stay symmetrical and centered inside the phone frame.

### C. Hero (`RoomWipeHero.tsx`), Snap (`HomeSnapController.tsx`) & Loop (`InfiniteLoopShell.tsx`)
- **Single-Category Mobile Hero (`RoomWipeHero.tsx`):**
  - Use a responsive hook (`useIsPhoneLayout`, matching `(max-width: 767px), (max-height: 500px) and (pointer: coarse)`) [Builder Call] so both portrait phones (`320×568`, `375×812`) and landscape phones (`844×390`) get the stripped mobile hero without breaking `768×1024` tablets or desktop. Default safely before mount without hydration mismatch.
  - When mobile (`isPhoneLayout === true`):
    - Slice hero rooms to `rooms.slice(0, 1)` (only **Living**, `rooms[0]`, matching `RoomWalkIntro`'s living room for a seamless visual handoff).
    - Reduce track height from `625svh` (`5 * 105 + 100`) to `165svh` (a crisp `100svh` sticky viewport with `65svh` empty-to-furnished wipe travel — fast, rewarding, zero fatigue).
    - Update the top pill on mobile to show `Living · Empty space` / `Living · Furnished` (no misleading `01 / 05` when only 1 category is shown) and a secondary quick pill `"All 5 rooms ↓"` that scrolls smoothly to `#sec-categories`.
    - Hide the right-edge Room Index Rail on mobile/landscape-phone (`isPhoneLayout` renders `null` for the rail, complementing `hidden md:flex`).
    - Adapt hero padding (`pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))]`), typography (`text-[clamp(2.15rem,9vw,5.25rem)]`), and landscape-phone compaction (`max-height: 500px` media query tightens spacing and font scale so CTA button never falls off-screen).
  - When tablet/desktop (`>= 768px` and not landscape-phone): preserve all 5 rooms (`rooms.length * 105 + 100 svh`), `01 / 05` counter, and right-edge Room Index Rail.
  - Update `RoomWipeHeroTopMirror` cleanly (and hide the `InfiniteLoopShell` clone on `< 1024px`).
- **`HomeSnapController.tsx`:**
  - Add `if (window.innerWidth < 1024) return;` inside the `onScroll` settle timer (matching `onWheel`) so touch scrolling on phones and tablets is 100% native with zero snap-back interruptions.
- **`InfiniteLoopShell.tsx`:**
  - On `< 1024px` (or `pointer: coarse`), do NOT render the `112svh` bottom `RoomWipeHeroTopMirror` loop clone and do NOT auto-wrap scroll to `y=0` (prevents iOS/Android overscroll bounce glitches). Instead, show a clean `"Back to top"` button strip above/below the footer on mobile & reduced-motion viewports.

### D. Home Post-Hero Sections (`ShowcaseClient.tsx` children)
1. **`CategoryAccordionSection.tsx`:**
   - Desktop (`lg+`): keep the 5-panel horizontal auto-expanding accordion.
   - Mobile & Tablet (`< lg`): replace the tall 5-card vertical grid with a **horizontal scroll-snap carousel** (`flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 df-no-scrollbar -mx-5 px-5 sm:-mx-8 sm:px-8`) where each card is `flex-[0_0_78vw] sm:flex-[0_0_44vw] aspect-[4/3] snap-start`. Since the mobile Hero shows only 1 category, this immediately lets mobile shoppers swipe through Living, Bedroom, Outdoor, Work from Home, and Foyers in one screen height! Add compact room indicator dots/links below.
2. **`BestsellersSection.tsx`:**
   - Desktop (`md+`): keep 3-column grid (`grid-cols-1 md:grid-cols-3`).
   - Mobile (`< md`): render a **horizontal scroll-snap rail** (`flex overflow-x-auto snap-x snap-mandatory gap-4 -mx-5 px-5 pb-2 df-no-scrollbar` with `flex-[0_0_80vw] sm:flex-[0_0_46vw] snap-start` cards, or toggleable grid) so all 3 bestsellers stay scannable in one viewport height with a clear peek of the next card.
3. **`CraftProofReelSection.tsx` & `BrandStoryAndSpacesSection.tsx`:**
   - Desktop (`lg+` AND viewport height `>= 620px`): keep full `260svh` / `280svh` sticky scroll-scrubbed morphing stages.
   - Mobile & Tablet / Short Landscape (`< 1024px` OR `max-height: 619px`): render as a **non-sticky, auto-sized tap/swipe showcase** (`h-auto py-12`) with the stage selector pills (`01..04`) horizontally scrollable (`overflow-x-auto df-no-scrollbar`), an `aspect-[16/10]` morphing photo frame (no `min-h-[540px]` `overflow-hidden` trap!), and clean typography below — zero clipping at any screen height or width!
4. **`CustomizationFlexSection.tsx`:**
   - Keep zero-photo marquee + metrics; on `< 400px`, use `grid-cols-3 gap-3` with `clamp(1.2rem, 5vw, 2.2rem)` metric values and `min-h-[44px]` on `"Open customizer ->"`.
5. **`ProcessJourneySection.tsx`:**
   - Desktop (`lg+` AND `min-height: 620px`): keep `275svh` sticky cinema card.
   - Mobile & Tablet / Short Landscape (`< 1024px` OR `max-height: 619px`): render the rounded cinema card statically (`h-auto`) with scrollable 6-step pills (`Ordered` .. `Installed by Us`), swipeable/tappable `aspect-[16/9]` stage, and caption below the image on `< sm` so captions never cover the photo or clip.
6. **`D2cFooter.tsx`:**
   - Stack newsletter + 2-column links cleanly on `< sm`, 4 columns on `sm+`, `min-h-[44px]` touch rows on coarse pointers, and bottom safe-area padding (`df-safe-bottom`).

### E. Navigation & Global Modals / Drawers
1. **`ShowcaseNavbar.tsx`:**
   - Top bar (`h-16`, `px-4 sm:px-8 lg:px-12` + safe-area horizontal insets): ensure Search, Account, Cart (`min-h-[40px] sm:min-h-[36px]`, `44px` on coarse pointer), and Menu buttons never crowd the logo on `320px` screens (`gap-1`).
   - Treat both `< 768px` width AND `(max-height: 500px) and (pointer: coarse)` landscape phones as mobile-drawer mode (hide desktop `nav` and show the hamburger trigger on landscape phones too so the full-height drawer scrolls cleanly instead of opening a tall `md` mega-menu over a `390px` viewport) [Builder Call].
   - Upgrade `#d2c-mobile-menu` into a full-viewport (`h-[calc(100dvh-4rem)]`, `overscroll-behavior: contain`, `df-safe-bottom`) mobile drawer with:
     - Quick Search bar button at top of drawer.
     - **Collapsible Room accordions** (`Living`, `Bedroom`, `Outdoor`, `Work from Home`, `Foyers`) that expand to show their sub-ranges + `"All <Room>"`, replacing the flat unsorted wall of links.
     - Sticky bottom quick links (`Shop all`, `Curated sets`, `About`, `Account / Sign in`, `Help`).
2. **`QuoteBagDrawer.tsx` & `AccountSheet.tsx`:**
   - Mobile full-width / `100dvh` slide-over (`w-full sm:max-w-lg` for Bag, `sm:max-w-md` for Account) with `overscroll-behavior: contain`, `df-safe-bottom` on the sticky footer CTA bar, `44px` qty `-/+` and close buttons, and wrapping line-item actions so long product names + SKUs never overflow on `320px`.
3. **`CustomizeModal.tsx` & `FabricLibraryDrawer.tsx`:**
   - On `< md`: anchor as mobile bottom-sheet / near-full modal (`items-end sm:items-center`, `p-0 sm:p-5`, `rounded-t-2xl sm:rounded-2xl`, `h-[94dvh] sm:h-[min(92svh,700px)]`, `df-safe-bottom`).
   - In `FabricLibraryDrawer.tsx` on `< md`: use a **compact horizontal header strip** for the live preview (`h-24` thumbnail + cloth swatch side-by-side instead of `h-40` stacked vertically) so the 17 fabric books below get `>= 65%` of the mobile screen for effortless scrolling! Keep the split 42% / 58% two-pane layout on `md+`.
   - Ensure category filter tabs scroll horizontally cleanly (`df-no-scrollbar`) and swatches meet comfortable touch sizing (`>= 44px` tap cells on mobile).
4. **`SearchOverlay.tsx` & `TrustPolicyModal.tsx`:**
   - `SearchOverlay`: `max-h-[92dvh]`, sticky search header, `text-base` input, `grid-cols-2 sm:grid-cols-4` cards, `44px` close/clear controls.
   - `TrustPolicyModal`: Mobile bottom-sheet (`items-end sm:items-center`, `max-h-[90dvh]`, `df-safe-bottom`), horizontally scrollable topic tabs, single-column warranty matrix on mobile.

### F. Product Cards, Set Cards, Catalogs & `StageCraftOverlay`
1. **`ShowcaseProductCard.tsx`:**
   - Add container query responsiveness (`.df-pc` wrapped in `@container`) so at narrow card widths (e.g. `2-col` mobile grid at `320px–375px` where each card is ~`140px–165px` wide), title/price stack cleanly (`flex-col` under `190px`), swatch count caps at 4 + `+N`, and `"Add"` CTA stays readable without overflowing.
   - **Touch alternative for hover lifestyle swap:** On touch/coarse pointers (`@media (hover: none)`), show a crisp top-left / bottom-left `"Room"` / `"Studio"` pill toggle button (`min-h-[32px]` visual, `44px` hit area) so touch users can flip between cutout and room photo without accidentally navigating!
2. **`ShowcaseSetCard.tsx`:**
   - On `@media (hover: none)`, display the `"View set"` + piece-count pill visibly in the bottom-right corner at rest (with subtle bottom scrim) so mobile shoppers know it opens an interactive room set.
3. **`StageCraftOverlay.tsx` & `StageCraftOverlay.css`:**
   - **Touch pin activation (`SetDetailClient` & `ProductDetailClient`) [Builder Call]:** On touch/coarse-pointer devices (`@media (hover: none), (pointer: coarse)`), when `hideHud` is `true` (as in `SetDetailClient`), show callout dots at rest (`visible` defaults to `true` on touch when `hideHud` is true) and activate/switch the card on dot tap (tapping the active dot or stage background closes the card). When `hideHud` is `false` (as on PDP), keep `"Inspect craft"` pill visible (`44px` hit target) to toggle pins.
   - **Below-stage mobile card placement (`< 640px`) [Builder Call]:** On `< 640px`, keep `.sco-root` focused on the image plane (`dots` only; hide floating `.sco-glass` and `.sco-line` inside `.sco-root` via CSS) and render the active callout card (part label, detail, interactive swatches, `"View product"` link) **in normal flow directly beneath the stage container** (outside the `overflow-hidden` frame, via a dedicated mobile callout slot coordinated with `ProductDetailClient` / `SetDetailClient`). This guarantees zero clipping on `320px` screens, zero collision with `d2c-pdp-shown-chip`, and zero void above `hideHud`.
   - Keep floating hairline elbow + `.sco-glass` callouts inside `.sco-root` on `>= 640px` (`sm+`) so desktop E2E bounds tests (`craftCheck.withinStage`) remain identical.
   - Ensure `.sco-dot-btn` and `.sco-pill` expand to `44px` hit targets on `@media (pointer: coarse)`.
4. **`ProductsCatalogClient.tsx` & `CategoryLandingClient.tsx`:**
   - Add a mobile-visible **1-col / 2-col density toggle** (`sm:hidden`) next to `Filter` so phone shoppers can choose between large editorial cards (`1 col`) and quick comparison (`2 col`), while keeping `2 / 3 / 4` toggle on `sm+`.
   - Ensure the sticky category tab bar works cleanly on `320px` (scrollable horizontal tabs on left, compact `Filter` + view toggle on right) and converts the Filter drawer into a mobile bottom-sheet with `df-safe-bottom`.

### G. Product Detail Page (`ProductDetailClient`, `ProductDimensionsSection`, `PdpCraftPillarsSection`, `ProductReviewsAndWishlist`) & `SetDetailClient`
1. **`ProductDetailClient.tsx`:**
   - **Above-the-Fold Mobile Gallery:** On `< lg`, size gallery slides to `h-[44dvh] min-h-[240px] max-h-[360px]` (and `h-[52dvh] min-h-[200px]` in landscape `< 500px` height) instead of `calc(100dvh - 3.5rem)` so title, price, and primary action appear above/near the fold immediately. Make carousel prev/next buttons & slide marker pills visible on touch (`[@media(hover:none)]:opacity-100`).
   - **No Chrome Stacking Collision on `< lg` [Builder Call]:**
     - Hide the top `d2c-pdp-sticky-bar` on `< lg` (`hidden lg:block`) so mobile/tablet shoppers never get stacked top + bottom `"Add to cart"` bars or lose vertical space to dual sticky headers! (On `lg+`, `d2c-pdp-sticky-bar` remains unchanged for desktop E2E parity.)
     - Render a single fixed **Mobile Bottom Thumb Bar** (`lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/96 backdrop-blur-md border-t border-[#e6e3dd] px-4 pt-2.5 df-safe-bottom`) showing live configured price + `"Customize"` quick-scroll button + `"Add to cart"` primary CTA (`min-h-[44px]`). Add `pb-24 lg:pb-0` on the PDP container/footer so nothing is obscured.
   - **Sticky Live Preview on Mobile (`< lg`) [Builder Call]:**
     - Restructure `#d2c-pdp-customizer` wrapper so the Center Preview Stage (`Product / Fabric / Wood & Core`) sits directly above the 1-2-3 Configurator Card on `< lg` in a non-grid block container (allowing `sticky` to travel across Step 1 -> Step 3!), sized compactly at `h-[30dvh] min-h-[190px] max-h-[260px]` and **sticky at `top-[var(--d2c-nav-h,64px)]` ONLY when viewport height `>= 600px`** (`min-h-[600px]` media guard, so landscape phones `844×390` scroll the preview naturally without locking the screen!).
     - Place a concise mobile summary header (range, title, live price, MRP, dispatch badge) above the preview on `< lg`, and render `"Highlights"` + `"Pairs well with"` below the configurator on `< lg`, while keeping the exact 3-column `lg:grid-cols-12` order (`Left lg:col-span-3` | `Center lg:col-span-5` | `Right lg:col-span-4`) on `lg+`.
   - **Touch Swatches & Pincode:** Ensure Step 1 size cards (`grid-cols-2 sm:grid-cols-4`), Step 2 fabric swatches (`grid-cols-4` on `375px+`, `grid-cols-3` on `< 360px`), and Step 3 controls have comfortable `44px` tap targets and `16px` (`text-base sm:text-[13px]`) pincode input on mobile.
2. **`PdpCraftPillarsSection.tsx`:**
   - Desktop (`lg+` & `min-height: 620px`): keep scroll-activated sticky 6-chapter layout.
   - Mobile/Tablet (`< 1024px` or short screens): render static compact layout (`h-auto`) with horizontally scrollable chapter chips, `aspect-[16/10]` craft photo, and active card — zero top clipping.
3. **`ProductDimensionsSection.tsx`:**
   - Remove fixed `lg:h-[calc(100svh-4rem)]` constraint on `< lg`; keep `min-w-0` on the 3-card fit grid and ensure both orthographic `<svg>` schematics (`viewBox="0 0 240 190"` and `0 0 360 190`) scale cleanly down to `320px`.
4. **`ProductReviewsAndWishlist.tsx`:**
   - Ensure review cards (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`), rating stars (`44px` touch target on mobile), and review form inputs (`text-base sm:text-xs`) adapt cleanly on phones.
5. **`SetDetailClient.tsx`:**
   - On `< lg`, keep the interactive `LiveSetStage` room preview sticky (`sticky top-[var(--d2c-nav-h,64px)] z-30` only when viewport height `>= 600px`) above the finish mixer while editing pieces, render the active `StageCraftOverlay` callout card below the stage on `< 640px`, add a mobile bottom sticky `"Add complete set"` bar (`lg:hidden df-safe-bottom`, with `pb-24 lg:pb-0`), and increase piece swatch dot hit areas (`w-9 h-9` on mobile).

### H. Transversal Store Pages (`cart`, `checkout`, `checkout/pay`, `order/[id]`, `account`, `login`, `about`, `help`, `dealer`, `policies`, `SetsCatalogClient`)
- **`SetsCatalogClient.tsx`:** Add mobile `1-col` / `2-col` density or clean stacked layout (`gap-5`), keep sticky filter bar scrollable on `320px`.
- **`src/app/showcase/cart/page.tsx`:** Refactor item row from single cramped `flex justify-between` to responsive `flex-col sm:flex-row` so thumbnail + details sit cleanly above price + `44px` quantity/delete controls on `< 640px`; add mobile sticky bottom `"Proceed to Checkout"` bar (`lg:hidden df-safe-bottom`).
- **`CheckoutClient.tsx`:** Add a collapsible mobile `"Order Summary"` accordion above Step 1 (`lg:hidden`) so buyers see shipping, GST, and total upfront before scrolling; add real-time inline validation (`onBlur`/`onChange`), full HTML `autocomplete` attributes, smart defaults (auto-populated city/state from pincode, pre-selected earliest slot, `hasLift: true`), `text-base sm:text-sm` inputs, `44px` slot chips, and mobile sticky `"Continue to Payment"` footer bar (`lg:hidden df-safe-bottom`).
- **`checkout/pay/page.tsx` & `order/[id]/page.tsx`:** Ensure header status/total blocks stack cleanly (`flex-col sm:flex-row`), timeline stages scroll or stack cleanly on `320px`, and download/cancel/claim buttons meet `44px` touch height.
- **`AccountDashboardClient.tsx` & `LoginClient.tsx`:** Parallelize initial loads (`Promise.all`), paginate orders, add optimistic UI updates for wishlist/profile preferences, ensure OTP input (`autoComplete="one-time-code"`), address cards, and DPDP buttons stack cleanly on `320px` with `16px` mobile inputs and `44px` targets; on `LoginClient.tsx` mobile (`< lg`), show a compact editorial brand banner above the OTP form.
- **`AboutClient.tsx`, `help/page.tsx`, `dealer/page.tsx`, `policies/page.tsx`, `policies/[slug]/page.tsx`:** Audit typography (`clamp`), padding (`px-4 sm:px-8 lg:px-12`), `16px` mobile form inputs with inline validation and `autocomplete`, `44px` topic chips, and responsive grids down to `320px`.

### I. Visual Physics, OKLCH Brand Palette & UX Laws
- **OKLCH Palette Derived from Logo (`#FF7700`):** Express `--d2c-orange` (`oklch(0.705 0.195 47)` / `#FF7700`), `--d2c-orange-hover` (`oklch(0.64 0.19 46)`), warm surfaces (`oklch(0.99 0.004 80)` / `oklch(0.972 0.006 80)`), ink (`oklch(0.185 0.006 75)`), and tri-state status tokens (`Green`, `Orange`, `Red`) in OKLCH inside `.df-d2c-root` with hex fallbacks.
- **One Primary CTA per Screen/Frame & Early Totals:** Only one `#FF7700` primary CTA button is prominent per screen/frame (secondary actions use dark charcoal or hairline borders); delivery cost / free-shipping threshold (`₹50,000`) and GST-inclusive totals appear early on PDP price line, QuoteBag header, Cart summary, and top Checkout summary.
- **Live All-Customization Preview (Anchor Product: `olive-sofa` / Serene Curve Modular Sofa):** All customization choices (size `2s`/`3s`/`4s`/`l`, Left/Right chaise mirror, Studio boucle swatches, 17-book shades, Own-Fabric calico overlay, timber/plinth finish, cushion firmness) stay visible in linear Steps 1–3 and reflect live in `LiveProductPreview` (silhouette/cutout + scale + mirror + tint/dye + live plinth/core visual badge + dimensions).
- **Labeled Icons & Matched Weight:** Every icon-only or compact action control carries a visible short label (`Search`, `Account`, `Cart`, `Menu`, `Room`, `Filter`, `1 col`, `2 col`, `Customize`, `Remove`, `Prev`/`Next`), with Lucide `strokeWidth` matched to surrounding font weight (`1.55` for regular text, `1.9` for semibold CTAs).
- **Motion Physics & Choreography:**
  - Dropdowns/popovers `150–220ms`, entries `190–240ms`, exits shorter (`135–165ms`), starting popovers/menus at `scale(0.95)`.
  - Arc trajectories (`df-arc-in` via separated X/Y curves / subtle arc path) + tactile squash-and-stretch (`scale(0.96, 1.03)` -> `scale(1)`) on press/pop.
  - Follow-through (`--df-follow-delay: 50ms` on inner details/labels after container motion) + `50ms` row/card stagger (`--stagger-idx`, capped cleanly).
  - Masked edges (`mask-image` gradients on scrollable horizontal rails & carousels), mask/clip-path reveals, blurred icon swaps (`MorphIcon`), pulse-to-confirm (`df-pulse-confirm`), in-place element expansion (accordions/steppers/inline delete wobble instead of jarring swaps), elastic edge rubberband feedback on carousels, and focus staging (backdrop dim/blur + origin beacon + heading focus). All respect `prefers-reduced-motion: reduce`.

### J. Performance, Search, Caching, Media & DB Architecture
- **Search (Elasticsearch + Debounce + Pagination):** Add paginated `GET /api/showcase/search` (and `GET /api/showcase/products` pagination) backed by an Elasticsearch HTTP client when `ELASTICSEARCH_URL` is configured and an indexed PostgreSQL + weighted fuzzy/synonym fallback when unset; debounce client search inputs (`280ms` `useDebouncedValue`).
- **Redis Caching + Browser Caching:** Add `src/lib/d2c/cache.ts` supporting external Redis (`UPSTASH_REDIS_REST_URL` / `REDIS_URL`) with automatic in-memory TTL+LRU fallback, paired with `revalidateD2cTags()`, `Cache-Control` headers in `next.config.ts` (`_next/static`, `/showcase/*` media, `s-maxage=60, stale-while-revalidate=300` on public read APIs).
- **Optimized Images, Lazy Loading & Self-Hosted Fonts:** Enable `formats: ['image/avif', 'image/webp']` in `next.config.ts`, remove unnecessary `unoptimized` flags where safe, keep `priority` strictly for LCP hero/slide 0 while lazy-loading off-screen/below-fold images with accurate `sizes`, and keep build-time self-hosted fonts via `next/font/google`.
- **Skeletons, Optimistic UI, Parallelism & Background Jobs (`after()`):** Add Next.js `loading.tsx` skeletons across `/showcase/*` routes + inline async skeletons; optimistic updates on wishlist, cart, profile, review banner, newsletter; `Promise.all` for independent client/server fetches; offload SMS/email/notifications/telemetry/PDF prep to Next.js `after()` background jobs so responses clear the Doherty threshold (`< 400ms`).
- **DB Indexes, N+1 Fixes, Rerender Guards & Dependency Audit:** Replace the N+1 `upsert` loop in `api/showcase/cart/route.ts` with `createMany`, parallelize `checkDeliveryForPincode`, add Prisma indexes (`D2cProduct`, `D2cOrder`, `D2cOrderLine`), memoize heavy cards/rows (`React.memo`, stable callbacks), and audit/remove genuinely unused dependencies (`package.json`).

---

## 6. Verification Strategy

1. **Automated Unit & Static Gates:** `npx prisma validate`, `npx tsc --noEmit`, `npm run build`, `node --test tests/d2c-motion-utils.test.js tests/showcase-d2c-ux.test.js`.
2. **Existing Desktop E2E Regression (`tests/e2e/showcase.spec.ts`):** All tests pass at `1280×720` and `1280×800`.
3. **New Responsive & Mobile Playwright Matrix:** Verify zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`), single-category hero (`rooms` stripped to 1 on mobile, 5 on `>= 768px`), intro completion/skip, mobile navbar accordion drawer, sticky PDP preview + mobile bottom add-to-cart bar, mobile `FabricLibraryDrawer` / `QuoteBagDrawer`, `StageCraftOverlay` docked card, and Cart -> Checkout flow across:
   - Small phone: `320×568`
   - Standard mobile: `375×812` (touch / coarse pointer)
   - Landscape phone: `844×390`
   - Tablet / Foldable: `768×1024`
   - Desktop: `1280×720`

---

## 7. Left to the Builder

- Exact implementation of the responsive breakpoint/media hook (`useIsMobile` / `useMediaQuery`) so SSR hydration produces zero console warnings and zero layout flash.
- Exact Tailwind utility combinations and CSS custom properties inside `d2cEffects.css` and `StageCraftOverlay.css`.
- Specific task breakdown, helper extraction, and test assertions in the implementation plan.
