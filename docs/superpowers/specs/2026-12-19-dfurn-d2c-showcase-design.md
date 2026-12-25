# D'furn Production D2C Showcase Frontend Design

**Date:** 2026-12-19
**Status:** Ready for user approval (builder check resolved)
**Location:** Inside `optimistic-carson`, upgrading `/showcase` (`src/app/showcase/`, `src/components/showcase/`, `public/showcase/d2c/`)

---

## 1. Intent and Why

Build the complete production frontend for D'furn's D2C storefront inside `/showcase` before connecting backend commerce, payment, or customer auth APIs. The visual grammar is heavily inspired by `lujoliving.com` (warm cream negative space, calm monochrome typography, frameless product presentation, clean mega-menu, editorial category landings, and 3-column PDP), layered with D'furn's signature motion story: a cinematic doorway-to-outdoor-logo intro, empty-to-furnished scroll-driven horizontal wipe rooms, cipher-to-text reveals, counting numbers, shimmering prices, trigger-origin expanding transitions, and seamless endless looping pages.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Complete, responsive frontend covering Home (`/showcase`), Products (`/showcase/products`), 5 Category Landing pages (`living`, `bedroom`, `outdoor`, `work-from-home`, `foyers`), Product Detail pages (`/showcase/products/[id]`), About (`/showcase/about`), and Login / Sign-in (`/showcase/login`).
- Scoped `Geist` typography (`next/font/google`, SIL OFL, free for commercial use) on a `#fbf7ef` warm cream canvas with `#141311` primary ink, active states, and CTAs.
- Matched, cohesive generated photography stored in `public/showcase/d2c/` and wired exclusively through a single swappable media manifest (`src/components/showcase/d2cMediaManifest.ts`) so real shoots can replace generated visuals without rewriting components.
- Full motion system: GSAP paired-keyframe intro, scroll-driven empty-to-furnished horizontal over-wipe/morph room hero, auto-expanding category accordion strips, 0-100 order-to-delivery scroll/morph story, trigger-origin expansion (with View Transitions API where supported), hover product-to-in-use photo swaps, cipher-to-text transitions, counting numbers, and specular price shimmer.
- Seamless infinite scroll looping across all `/showcase` pages.
- Strict accessibility and reduced-motion parity (focus routing, keyboard controls, pause/skip buttons on auto-running motion, no stuck hidden content).

### Non-Goals
- Real payment processing, checkout gateway integration, or live ERP order creation.
- Production customer authentication backend or server-side account database. (Login / Sign-in uses client-side mock session state in `ShowcaseContext` + `sessionStorage` so the UX works end-to-end now.)
- Replacing or modifying the ERP routes (`/`, `/login`, `(dashboard)`), ERP fonts (`Google_Sans`), or `src/middleware.ts` auth rules (`/showcase` is already publicly allowed in middleware).
- Producing real camera-rail video shoots or full real-time 3D `.glb` room models.

### Anti-Goals
- Using `#FF7700` orange on buttons, tabs, active chips, or borders inside `/showcase` (violates the locked Lujo monochrome-warm aesthetic; orange stays restricted to the subtle D'furn logo dot/mark if present).
- Showing em dashes (`—`) anywhere in user-facing copy (D'furn mandate: use middle dot `·` for separators and en dash `–` for missing values).
- Showing prices outside product cards, PDP body, PDP sticky Add-to-Cart bar, or Cart drawer line items/totals (never on Hero room overlays, headlines, intro frames, or category strips).
- Leaving elements stuck at `opacity: 0` or clipping keyboard focus outlines with `clip-path` / `overflow: clip`.
- Hard-stopping scroll at the footer or jumping with a white flash on loop wrap.

## 3. Constraints and Existing Codebase Context

- **Framework:** Next.js `16.5.0` (App Router, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `5`, Tailwind CSS v4.
- **Libraries already installed:** `gsap` (`^3.15.1`), `lucide-react` (`^1.53.0`), `sonner` (`^2.0.8`), `three` (`^0.187.0` — not used for the intro/hero). No new heavy runtime dependencies required.
- **Existing assets & code to reuse/upgrade:**
  - `src/components/showcase/catalogInventory.generated.ts`: 91 existing Living & Outdoor SKUs (`Sofas`, `Outdoor Sofas`, `Outdoor Chairs`, `Outdoor Tables`, `Loungers`, `Swings`).
  - `public/photos/products/`: 91 studio product cutouts and `*-swatch.webp` macro textures (all 91 swatch macros exist on disk and will be wired into the enrichment layer).
  - `public/showcase/factory-montage.mp4` and `.webm` + `factory-poster.jpg`.
  - `src/components/showcase/ShowcaseContext.tsx`, `originUtils.ts`, `ShowcaseMicroUI.tsx`, `QuoteBagDrawer.tsx`, `quotePricing.ts`, `searchUtils.ts`, `showcaseStorage.ts`.
  - Middleware (`src/middleware.ts`) already exempts `/showcase` without login.
- **Clean-slate retirement (user decision `2B`):** Retire legacy orange `CustomCursor.tsx`, `EN | HI` toggle (`EN_HI_COPY`), `FactoryApertureLoader.tsx` (and its CSS hook in `src/app/globals.css`), `HeroSection.tsx`, `HomeProductsSection.tsx`, `RigidityMacroSection.tsx` (`StageCraftOverlay`), `ShopTheLookSection.tsx`, `CustomizeModal.tsx`, and the Three.js 3D Kiya Chair viewer (`src/components/showcase/chair3d/`). Rewrite `tests/showcase-landing.test.js`, `tests/showcase-d2c-ux.test.js`, and `tests/e2e/showcase.spec.ts` to test the new D2C storefront contract.
- **Preview catalog enrichment (user decision `1A`):** Keep `catalogInventory.generated.ts` untouched (so regeneration never loses overrides). Add `src/components/showcase/d2cCatalogEnrichment.ts` overlaying realistic preview `₹` prices (for the 81 currently unpriced Outdoor SKUs), formatted `L × B × H mm` specs (including converting any legacy `cm` dimensions to `mm`), material-family tags (`Boucle`, `Outdoor Acrylic`, `Star Rope`, `Flat Wicker`, `Timber`), swatch matrices, and the existing `*-swatch.webp` macro URLs. Clearly mark enriched fields with `isPreviewPricing: true` so real ERP data can replace them later cleanly.
- **Formatting standards:**
  - Dimensions strictly formatted `L <num> × B <num> × H <num> mm` (`B` for Breadth, never `W`).
  - Prices strictly Indian Rupees (`₹`, `en-IN` locale formatting).
  - Zero em dashes (`—`) in UI copy.
  - Local repo only (never run `git push`).
- **Modern web standards:**
  - Native `popover` / `<dialog>` entry/exit animations declare `transition-behavior: allow-discrete` separately after `transition`, include `overlay` where moving to/from top layer, and include the Firefox `data-closing` exit fallback when native discrete `display` transition is unsupported.
  - View Transitions (`document.startViewTransition`) guard for support, guarantee unique `view-transition-name` per transition, clear temporary names on `finished`, apply `fit-content` to transitioned text elements, and programmatically move focus (`tabindex="-1"`) to the updated heading/panel.
  - Native CSS scroll-driven animations gated by `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))` with GSAP/IntersectionObserver fallback.
  - Reduced motion handled per rule (`@media (prefers-reduced-motion: no-preference)` for spatial motion; never global `animation-duration: 0.01ms`).
  - Auto-running animations longer than 5 seconds expose a visible, keyboard-accessible Pause/Play or Skip control (WCAG 2.2.2).

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| --- | --- | --- | --- |
| **1. Paired-Keyframe GSAP Choreography + CSS Wipe/Morph + Origin Transitions** | High-res matched generated keyframes orchestrated with GSAP timelines (`scale`, `translate`, split `clip-path`), horizontal scroll-scrubbed room wipes, native View Transitions + origin vars, and a swappable media manifest. | 60fps on desktop and mobile, photorealistic immediately, tiny runtime overhead, real shoots swap in via manifest with zero rewrites. Less free 3D orbit than WebGL. | **Selected by user** |
| **2. Real-Time Three.js Walkthrough** | Build 3D rooms, doors, glass sliders, and furniture meshes in Three.js. | True 3D camera parallax, but festive people, weaves, and residential styling look synthetic without studio-authored `.glb` assets and hurt mobile FPS. | Rejected |
| **3. Canvas Frame-Sequence Video Scrubbing** | Scrub 60 to 120 extracted video frames per transition on `<canvas>`. | Best after real motorized camera-rail footage exists, but without real video today produces flicker and multi-MB payloads. | Rejected (future upgrade path if video is shot) |

## 5. Design System Tokens (Scoped to `/showcase`)

Load `Geist` (`weight: 300–700`, CSS var `--font-geist`) via `next/font/google` in `src/app/showcase/layout.tsx` and apply `.df-d2c-root` to the `/showcase` subtree so ERP styles/fonts remain unaffected.

- **Canvas (`--d2c-bg`):** `#fbf7ef` (`rgb(251, 247, 239)`, `hsl(40, 60%, 96%)`)
- **Soft Stage / Card Tint (`--d2c-surface`):** `#f3eee4`
- **Hairline Border (`--d2c-line`):** `#e5dfd4`
- **Primary Ink / Active / CTA (`--d2c-ink`):** `#141311`
- **Secondary Ink (`--d2c-ink-2`):** `#5a564f`
- **Muted Ink (`--d2c-muted`):** `#7c766d`
- **Lift White (`--d2c-white`):** `#ffffff` (inputs, search overlay cards)
- **Active State Rule:** Solid `#141311` with `#fbf7ef` label for active tabs, selected chips, and primary `ADD TO CART` pill buttons.
- **Typography Scale:** Clean architectural Geist sans, tight tracking on display headings (`-0.03em` to `-0.04em`), generous line-height on editorial body (`1.55`), `font-variant-numeric: tabular-nums` on every counting/price/step number.

## 6. Swappable Media Manifest and Generated Assets

Create `src/components/showcase/d2cMediaManifest.ts` exporting typed URLs for every scene, room pair, lifestyle hover image, rigidity macro, customization visual, and 0-100 journey frame. Every component reads images strictly from this manifest (never hardcoded `/showcase/d2c/...` strings inside JSX).

**Layout references (external, inspected during design):**
- `products_or_shop_navbar_hover.png`: Full-width flat `#fbf7ef` mega-menu below header, left vertical range links, right 2 crisp editorial photo cards.
- `autoexpanding_category_explore_section_homepage.png`: 5 side-by-side vertical category panels where active panel expands wide with horizontal label/CTA and collapsed panels show rotated vertical titles + `+`.
- `product_category_selected_page.png`: Spacious masthead (large title + 2-line intro), horizontal uppercase sub-range tabs on left, `FILTER` + `VIEW` toggle on right, frameless 3-col cards on soft tint.
- `product_page_1.png`: 3-column full-bleed top strip (studio / in-use / fabric macro) + sticky bottom bar (title left, swatch dropdown center, black pill `ADD TO CART · ₹XX,XXX` right).
- `products_page_2.png`: 3-column lower PDP (left description/price/bullets/Pairs well with, center tall `#f3eee4` frame with `PRODUCT`/`FABRIC` toggle, right material family underline tabs + square swatch matrix + `Request a Sample` + specs).

**Target generated asset set (~55 cohesive images under `public/showcase/d2c/`, architect's call within open generation budget):**

1. **Intro Sequence (`public/showcase/d2c/intro/`):**
   - `01-door-exterior.jpg` (architectural teak/dark-oak entrance door from exterior foyer)
   - `02-room-empty.jpg` (warm sunlit empty modern living room, floor-to-ceiling sliding glass door on right wall, calm cream plaster walls)
   - `03-room-festive.jpg` (same camera angle furnished with D'furn modular curved sofa, marble coffee table, warm festive evening lighting, joyful Indian family/friends gathering)
   - `04-sliding-door-glass.jpg` (framing looking directly through large black-framed sliding glass doors toward terrace garden)
   - `05-outdoor-empty.jpg` (sun-drenched empty travertine terrace/garden courtyard with lush greenery, matching camera height)
   - `06-outdoor-furnished.jpg` (same terrace furnished with D'furn woven rope outdoor sofa, lounge chair, loungers, and warm lantern accents)
   - `07-logo-closeup.jpg` (macro close-up on the woven outdoor lounge armrest/frame showcasing an understated, clean embossed brushed-metal / stitched subtle `d'furn` logo badge — fallback/composited cleanly if AI typography varies, by overlaying crisp SVG `d'furn` wordmark accurately in the frame!)
2. **Home Hero Empty/Furnished Room Pairs (`public/showcase/d2c/hero/`):**
   - 5 matched pairs (`empty` + `furnished`, same camera position, seated eye height, calm upper-left wall/sky for white copy):
     - `living-empty.jpg` / `living-furnished.jpg`
     - `bedroom-empty.jpg` / `bedroom-furnished.jpg`
     - `outdoor-empty.jpg` / `outdoor-furnished.jpg`
     - `wfh-empty.jpg` / `wfh-furnished.jpg`
     - `foyers-empty.jpg` / `foyers-furnished.jpg`
3. **Auto-Expanding Category Strips (`public/showcase/d2c/categories/`):**
   - 5 portrait/tall editorial images: `cat-living.jpg`, `cat-bedroom.jpg`, `cat-outdoor.jpg`, `cat-wfh.jpg`, `cat-foyers.jpg`.
4. **Outdoor Rigidity & Liveliness (`public/showcase/d2c/rigidity/`):**
   - `water-beading.jpg` (monsoon droplets beading on quick-dry outdoor rope & acrylic weave)
   - `aluminum-weld.jpg` (clean macro of matte powder-coated 6063-T5 marine aluminum joinery)
   - `liveliness-sun.jpg` (sunlit lively terrace scene showing outdoor cushions and rope loungers in everyday use)
5. **Customization & Variations (`public/showcase/d2c/custom/`):**
   - `swatches-flatlay.jpg` (overhead architectural flat-lay of boucle, outdoor acrylic textiles, braided ropes, natural teak/walnut blocks, powder-coat chips on `#fbf7ef`)
   - `weave-detail.jpg` (close-up macro of star-woven outdoor rope and textured upholstery stitching)
6. **0-100 Order-to-Delivery Journey (`public/showcase/d2c/journey/`):**
   - 5 sequential editorial images: `step-00-order.jpg`, `step-25-blueprint.jpg`, `step-50-craft.jpg`, `step-75-dispatch.jpg`, `step-100-home.jpg`.
7. **Lifestyle "In-Use" Hover Photos & Curated Preview Cutouts (`public/showcase/d2c/lifestyle/` & `public/showcase/d2c/preview-products/`):**
   - 10 bespoke lifestyle in-use photos (person sitting/relaxing/working on the piece in an architectural cream room) for featured bestsellers across all 5 categories, plus 5 category-level lifestyle fallbacks for long-tail SKUs among the 91 cutouts.
   - Studio cutouts on `#f3eee4` for newly curated preview SKUs: 4 Bedroom (`Upholstered Beds`, `Bedside Tables`, `Bedroom Benches`, `Reading Chairs`), 4 Work from Home (`Work Desks`, `Ergonomic Chairs`, `Credenzas & Shelving`, `Task Tables`), 4 Foyers (`Console Tables`, `Entry Benches`, `Shoe Cabinets`, `Accent Poufs`), plus 4 Living fillers (`Lounge Chairs`, `Side Tables`) = 16 new preview SKU cutouts.
8. **About & Login Editorial Banners (`public/showcase/d2c/pages/`):**
   - `about-workshop.jpg` (craftsperson working calmly in D'furn studio, monochrome editorial vibe matching `products_or_shop_navbar_hover.png` right card)
   - `login-editorial.jpg` (quiet architectural cream living corner in soft morning light).

Note on image fidelity: if an AI-generated `02/03` or hero `empty/furnished` pair shows slight perspective drift, regenerate with explicit image-reference editing (passing the empty image as input to generate the furnished version when supported by `image-generator`) so horizontal wipe alignment looks seamless. For the subtle `d'furn` logo reveal in Intro beat 7, render the crisp SVG/HTML `d'furn` wordmark aligned in perspective over the macro armrest image so spelling is guaranteed 100% sharp.

## 7. Catalog Taxonomy (5 Core Categories + Ranges)

Map the 5 user-requested categories cleanly in `src/components/showcase/showcaseCategories.ts`:

| Slug | Title | Sub-ranges (shown in Navbar mega-menu & Category tabs) | Source SKUs |
| --- | --- | --- | --- |
| `living` | Living | `Sofas`, `Lounge Chairs`, `Swings`, `Side Tables` | Existing `Sofas`, `Swings`, living-tagged items from `catalogInventory.generated.ts` |
| `bedroom` | Bedroom | `Upholstered Beds`, `Bedside Tables`, `Bedroom Benches`, `Reading Chairs` | Curated flagship preview SKUs (realistic Indian `₹` pricing, `L × B × H mm`, materials, swatches, generated visuals) |
| `outdoor` | Outdoor | `Outdoor Loungers`, `Outdoor Sofas`, `Outdoor Lounge Chairs`, `Outdoor Tables`, `Swings` | Existing 70+ Outdoor SKUs from `catalogInventory.generated.ts` |
| `work-from-home` | Work from Home | `Work Desks`, `Ergonomic Chairs`, `Credenzas & Shelving`, `Task Tables` | Curated flagship preview SKUs + compatible studio chairs |
| `foyers` | Foyers | `Console Tables`, `Entry Benches`, `Shoe Cabinets`, `Accent Poufs` | Curated flagship preview SKUs |

**Legacy category route compatibility & URL contract (architect's call):**
- Canonical `?range=` query param values use kebab-case slugs (`sofas`, `lounge-chairs`, `swings`, `side-tables`, `beds`, `bedside-tables`, `bedroom-benches`, `reading-chairs`, `outdoor-loungers`, `outdoor-sofas`, `outdoor-chairs`, `outdoor-tables`, `work-desks`, `ergonomic-chairs`, `credenzas`, `task-tables`, `console-tables`, `entry-benches`, `shoe-cabinets`, `accent-poufs`) mapped cleanly to display labels in `showcaseCategories.ts`.
- Swings are cross-listed in **both** `living` and `outdoor`.
- Legacy category URLs redirect cleanly via Next.js `redirect()`: `/showcase/categories/sofas` -> `/showcase/categories/living?range=sofas`, `/showcase/categories/outdoor-sofas` -> `/showcase/categories/outdoor?range=outdoor-sofas`, `/showcase/categories/outdoor-chairs` -> `/showcase/categories/outdoor?range=outdoor-chairs`, `/showcase/categories/outdoor-tables` -> `/showcase/categories/outdoor?range=outdoor-tables`, `/showcase/categories/loungers` -> `/showcase/categories/outdoor?range=outdoor-loungers`, and `/showcase/categories/swings` -> `/showcase/categories/outdoor?range=swings`.
- Empty `Living` sub-ranges (`Lounge Chairs`, `Side Tables`) are populated with curated preview SKUs alongside `catalogInventory.generated.ts`.

**Pricing visibility rule (user decision):**
- Show `₹` prices (with `PriceShimmer` + `CountUpPrice`) on: **Product cards**, **Product Detail Page body**, **PDP sticky Add-to-Cart bar**, and **Cart drawer** line totals/subtotal.
- Do **not** show prices on: Home Hero walk-through overlays, Intro frames, Category accordion strips, Rigidity section, Customization hero, 0-100 Journey section, or navbar mega-menu.

## 8. Global Interaction & Motion Systems

### 8.1 Navbar (`ShowcaseNavbar.tsx`)
Exact Lujo structure adapted to the user's link list:
- **Layout:** Single `<header>` + single `<nav aria-label="Primary">`: Left `d'furn` logo wordmark (`<Link href="/showcase">`); Center-left links `Products` and `About`; Right icon buttons `Search`, `Account`, `Cart` (with animated numeric badge via `CountUpNumber`). Zero extra links (no currency switcher, no wishlist, no trade link).
- **Surface:** Transparent over hero at top (`scrollY < 48` on Home) with light ink (`#fbf7ef`); solid `#fbf7ef` with `#e5dfd4` bottom hairline and `#141311` ink everywhere else.
- **Hide on scroll down / Show on scroll up:** Compositor `translateY(-100%)` when scrolling down past `80px` with `> 6px` delta; `translateY(0)` immediately on scrolling up (`< -6px` delta) or near top (`scrollY <= 48`). Pinned visible whenever mega-menu, search, account, cart, or mobile menu is open, or while keyboard focus is inside `<header>`.
- **`Products` Mega-Menu:** Matches `products_or_shop_navbar_hover.png` — flat full-width `#fbf7ef` panel descending cleanly below the header with a `::before` hover bridge. Left column lists product ranges (`Outdoor Loungers`, `Outdoor Sofas`, `Outdoor Lounge Chairs`, `Outdoor Tables`, `Indoor Sofas`, `Swings`, `Beds & Headboards`, `Work Desks`, `Foyer Consoles & Benches`, plus `Shop all`); right side shows two crisp square/portrait editorial photo cards (left card dynamically previews the hovered range image with `CipherText` caption; right card highlights `About D'furn` using `about-workshop.jpg`). Triggered on hover (pointer devices) and click/Enter/Space (keyboard/touch), accessible via `button` with `aria-expanded` & `aria-controls` (no `<details>`/`<summary>`), Escape/click-outside/focusout dismiss.
- **Mobile Nav:** Uses the same semantic `<nav>` tree collapsed into a clean drawer/popover sheet below the breakpoint, preserving hover-free accordions for ranges.
- **Origin-Expanding Actions:** Clicking `Products`, `About`, `Search`, `Account`, `Cart`, any range link, or any product card calls `captureTriggerOrigin(el)` and opens the target overlay/drawer/route expanding directly from that button/link's bounding coordinates (using View Transitions API `document.startViewTransition` for in-app route morphs where supported, with `computeClampedOriginVars` + `@starting-style` fallback so it feels continuous in every browser).

### 8.2 CipherText (`src/components/showcase/CipherText.tsx`)
- Every heading, status label, finish name, tab caption, or dynamic text that enters the viewport or changes value transitions through a brief cryptic glyph-to-text decode (`A-Z 0-9 · / # _ +`, ~260–420ms, left-to-right settle with `requestAnimationFrame`).
- Uses `aria-label={text}` or a visually hidden final text span + `aria-hidden="true"` animated span so screen readers always announce clean final words, never scramble characters.
- Preserves reserved width/no layout shift where inline (`min-width` or monospace-stable fallback only during decode without jarring reflow).
- Under `prefers-reduced-motion: reduce`, renders final text immediately with zero scramble.

### 8.3 CountUpNumber & CountUpPrice (`src/components/showcase/CountUpValue.tsx`)
- Animates any numeric change or viewport reveal from previous value (or `0` on initial reveal) to the target number using ease-out cubic over ~450–650ms in `requestAnimationFrame`.
- `CountUpPrice` formats with Indian locale (`₹1,24,500`) and `tabular-nums`, wrapped in `PriceShimmer` whenever used for prices.
- Under `prefers-reduced-motion: reduce`, updates instantly to the target number.

### 8.4 PriceShimmer (Specular Reflection Effect)
- Applied **only** to rendered `₹` prices (product cards, PDP body, PDP sticky `ADD TO CART` bar, cart drawer).
- Uses CSS `background-clip: text` layered linear gradient on `#141311` (or `#fbf7ef` on dark `#141311` Add-to-Cart pill) with a crisp soft specular highlight band sweeping diagonally across the digits on hover and on a calm subtle loop (~4.2s interval, ~1.4s sweep, paused under `prefers-reduced-motion: reduce`). Ensures legible contrast at all times even in fallback browsers without `background-clip: text`.

### 8.5 Hover Cutout-to-In-Use Photo Swap (`ShowcaseProductCard.tsx`)
- Product cards sit frameless on `#fbf7ef` (product image sits cleanly on soft `#f3eee4` architectural plinth matching `product_category_selected_page.png` / `products_page_2.png` — zero card drop-shadow boxes or heavy borders).
- Default state: clean cutout studio product image matching selected swatch.
- Hover / keyboard `:focus-within` state: smooth crossfade + subtle scale (`1 -> 1.03`) to the product's in-use lifestyle photo from `d2cMediaManifest.ts` (e.g., person seated in a room), showing a tiny subtle bottom micro-caption (`In a room`). Leaves cleanly back to the cutout on pointer exit.
- Swatch dots below/above let users preview finishes instantaneously; selecting a swatch updates the product cutout, decodes the swatch label via `CipherText`, and counts the `₹` price via `CountUpPrice` + `PriceShimmer`.

### 8.6 Endless Looping Scroll Engine (`InfiniteLoopShell.tsx`)
- Wraps **all** `/showcase` routes (`Home`, `Products`, `Categories`, `PDP`, `About`, `Login`).
- Renders a mirrored, inert, `aria-hidden="true"` visual clone of the current page's top hero/header band (`loopTopBand` prop) immediately below the footer, sized to at least `100svh` (or full top header block height on inner pages so visual continuity matches the top at `scrollY = 0`).
- **Ease-in wrap mechanic:** When the user scrolls down past the footer into the mirrored top band, the scroll engine tracks entry progress, applies a gentle visual ease-in indicator (subtle top hairline / smooth damped scroll settle as the clone nears `y = 0`), and when the clone aligns cleanly with viewport top (within threshold after scroll stops or passes the wrap line), silently executes `window.scrollTo({ top: 0, behavior: 'instant' })` — eliminating any hard bottom stop and showing the exact same frame continuously.
- **Safety guards:** Disabled while any modal/drawer/intro overlay holds scroll lock; bypassed during hash navigation (`#sec-...`); cooldown timer (`400ms`) prevents rapid re-wrap ping-pong; inner mirrored clone carries `inert` + `aria-hidden="true"` so keyboard tab order and screen readers never enter duplicated DOM. On `prefers-reduced-motion: reduce`, displays a subtle clean `"Back to top"` cue inside the loop footer band instead of auto-wrapping mid-scroll while preserving seamless scroll.

### 8.7 Search Overlay, Account Panel, and Cart Drawer
- **Search Overlay (`SearchOverlay.tsx`):** Expands directly from navbar Search icon; live `useDeferredValue` search across all 5 categories, ranges, materials, and SKU names; instant result cards with hover lifestyle swap, `CipherText` match count, `CountUpNumber`, and `PriceShimmer`.
- **Account Popover / Sheet (`AccountSheet.tsx`):** Expands directly from navbar Account icon. Signed-out state: brief welcome + `Sign in` / `Create account` CTA leading to `/showcase/login` + order tracking preview link. Signed-in (mock) state: member name (`CipherText`), saved swatches count (`CountUpNumber`), sample recent orders list, and `Sign out`.
- **Cart Drawer (`QuoteBagDrawer.tsx` restyled):** Expands from navbar Cart icon on `#fbf7ef` / `#141311`; item list with swatch badge, quantity steppers, `CountUpPrice` + `PriceShimmer` subtotal/GST breakdown, and keeps the existing `quotePricing.ts` rules (`B2C/B2B` toggle, `₹50,000` free / `₹2,500` flat pan-India delivery fee, `18% GST`, Indian pincode/city autocomplete, WhatsApp handoff CTA, and confirmation reference code) inside `"Proceed to Request / Checkout Preview"` *(architect's call)*. Persists `bagItems` and `savedSwatches` in `localStorage` so cart state survives reloads *(architect's call)*. PDP `"Request a Sample"` records the swatch in `savedSwatches` (reflected in Account panel) and triggers a confirmation toast *(architect's call)*.

## 9. Cinematic Intro (`RoomWalkIntro.tsx`)

Plays once per session on `/showcase` entry (prepaint script in `layout.tsx` prevents flash when already seen; replayable via `"Replay intro"` button in footer; visible keyboard-accessible `"Skip intro"` pill at bottom-right at all times).

7-beat GSAP master timeline (~8.5s total, pause/skip controls, fast crossfade under `prefers-reduced-motion`):
1. **Door Opens (~1.4s):** Full-bleed architectural exterior door (`01-door-exterior.jpg`) splits/pivots open using perspective-framed CSS `clip-path` + subtle `rotateY` while the camera scales forward through the doorway.
2. **Empty Room (~1.0s):** Arrives inside `02-room-empty.jpg` with gentle forward drift and `CipherText` caption (`Every room begins empty.`).
3. **Furnished Festive Transition (~1.6s):** Horizontal wipe + soft morph dissolve reveals `03-room-festive.jpg` (same room filled with D'furn pieces and guests enjoying a festive gathering). Subtle warm vignette breathes as the camera holds.
4. **Pan to Sliding Glass Door (~1.0s):** Camera pans right toward the sliding glass door (`04-sliding-door-glass.jpg`), whose left/right framed panes slide smoothly apart horizontally.
5. **Empty Outdoor Space (~1.1s):** Camera glides through the open glass door into `05-outdoor-empty.jpg` with subtle pan and zoom-out revealing the open terrace/garden.
6. **Furnished Outdoor Morph (~1.4s):** Wipe/morph transforms empty outdoor space into `06-outdoor-furnished.jpg` populated with D'furn outdoor range pieces.
7. **Subtle Logo Match-Cut (~1.0s):** Camera zooms smoothly into `07-logo-closeup.jpg` centering an understated crisp SVG `d'furn` logo badge on the furniture piece; the logo then morphs seamlessly up/out as the curtain fades to reveal the live `/showcase` Home hero and navbar wordmark.

## 10. Page-by-Page Specifications

### 10.1 Home Page (`/showcase`)
Section sequence (followed by `D2cFooter` and the `InfiniteLoopShell` mirrored top band):
1. **Empty-to-Furnished Walk-Through Hero (`RoomWipeHero.tsx`):**
   - Sticky full-bleed `100svh` viewport stage with 5 rooms (`Living`, `Bedroom`, `Outdoor`, `Work from Home`, `Foyers`).
   - **Transition rule:** No arched middle doorway. For each room `i`: Phase A holds empty room slightly, Phase B scrubs a **horizontal over-wipe (`clip-path: inset(0 calc((1 - wipe) * 100%) 0 0)`)** with a subtle morph scale/contrast settle (`scale 1.03 -> 1.0`) revealing the furnished room, Phase C glides horizontally/cross-morphs smoothly into the next room's empty state, repeating continuously across all 5 rooms.
   - Overlay text (top-left, crisp white over subtle dark scrim, **no prices**): room index (`01 / 05` via `CountUpNumber`), room name (`CipherText`), one-line description, and `Explore <Room>` pill button opening `/showcase/categories/<slug>` via origin transition.
   - Right edge: minimal vertical room index (`Living`, `Bedroom`, `Outdoor`, `Work from Home`, `Foyers`) with hairline progress fill and click-to-jump.
   - Gentle settle snap when user stops mid-wipe so rooms never rest awkwardly half-clipped (with instant scroll override when user keeps scrolling).
2. **Auto-Expanding Category Explore Strip (`CategoryAccordionSection.tsx`):**
   - Adapted from `autoexpanding_category_explore_section_homepage.png` to warm architectural editorial cards on `#fbf7ef`.
   - 5 horizontal adjacent panels (`01 Living`, `02 Bedroom`, `03 Outdoor`, `04 Work from Home`, `05 Foyers`). Active panel expands wide (`flex: 4.5` desktop) showing full-bleed category photo, `CipherText` title, one-line tagline, and `EXPLORE <CATEGORY> ↗` link; collapsed panels (`flex: 0.75`) display rotated vertical title, `02` index, and `+`.
   - Auto-cycles smoothly every `5s`; pauses automatically on hover, keyboard focus, or user click; displays a visible Pause / Play icon toggle (WCAG 2.2.2) in the section header. Stacks cleanly as tap-to-expand vertical/horizontal cards on mobile.
3. **Outdoor Rigidity & Liveliness Showcase (`OutdoorRigiditySection.tsx`):**
   - Celebrates D'furn outdoor engineering: monsoon readiness, structural rigidity, and lively all-day comfort.
   - Features scroll-linked parallax/zoom stage switching between `water-beading.jpg`, `aluminum-weld.jpg`, `liveliness-sun.jpg`, and an embedded muted looping preview of `factory-montage.mp4` (with Pause/Play control).
   - Interactive proof hotspots/tabs displaying `CountUpNumber` engineering specs (`2,000+` UV hours, `45` min rapid-drain core, `2.0` mm 6063-T5 aluminum wall, `150` kg load rating) + `CipherText` captions.
4. **Bestsellers (`BestsellersSection.tsx`):**
   - Clean editorial heading (`Bestsellers` with `CipherText` subtitle + `View all` link).
   - 4-column desktop / 2-column tablet / 1-column mobile frameless product grid featuring curated top pieces across Outdoor & Living (plus featured Bedroom/WFH/Foyers teasers). Full swatch preview, hover cutout-to-lifestyle swap, `PriceShimmer` + `CountUpPrice`, quick `Add` button.
5. **Customization & Variations Flex (`CustomizationFlexSection.tsx`):**
   - Interactive visual configurator strip demonstrating breadth across ALL products: material families (`Boucle`, `Outdoor Acrylic`, `Star Rope`, `Flat Wicker`), color swatches, timber stains (`Teak`, `Walnut`, `Ash`), powder-coat frames (`Charcoal`, `Sand`, `Olive`, `Ivory`).
   - Selecting any variation crossfades the preview cutout/swatch texture, updates the `CipherText` material name, shows example `L × B × H mm` custom-sizing options, and animates breadth counters (`CountUpNumber`: `42+ weaves`, `18 powder coats`, `12 timber finishes`, `100% made to order`).
6. **0-100 Order-to-Delivery Scroll & Morph Story (`ProcessJourneySection.tsx`):**
   - Pinned sticky viewport scroll band stepping seamlessly from `00` to `100` (`CountUpNumber` giant tabular display + crisp horizontal progress rule):
     - `00` Ordered (customer places bespoke configuration)
     - `25` Received (studio verifies dimensions, fabric, finish)
     - `50` Crafted (TIG welding, rope weaving, upholstery in D'furn factory)
     - `75` Dispatched (QC inspection, protective crating, transit tracking)
     - `100` Delivered (white-glove placement in a happy home)
   - Each milestone cross-morphs its full-bleed photo frame (`clip-path` + `scale` + subtle opacity settle) and decodes its title/description via `CipherText`.
7. **Footer (`D2cFooter.tsx`):**
   - Grounded editorial footer (`#141311` card/band on `#fbf7ef` or calm dark contrast footer) with D'furn wordmark, navigation columns (Categories, Product Ranges, Studio & About, Account & Support), newsletter input with inline validation, `Replay Intro` trigger, and clean legal row (`© 2026 D'furn Modular Systems · Made in India`).

### 10.2 Products Page (`/showcase/products`)
Matches `product_category_selected_page.png` cadence:
- Spacious `#fbf7ef` masthead: large Geist `All Products` heading (`CipherText` count badge e.g. `90+ pieces`) + concise 2-line intro.
- Sticky sub-bar (tucks cleanly beneath the scroll-aware navbar): horizontal uppercase category/range tabs (`ALL`, `LIVING`, `BEDROOM`, `OUTDOOR`, `WORK FROM HOME`, `FOYERS`) with `#141311` underline/active indicator, plus right-side `FILTER` trigger (slide-over `#fbf7ef` filter drawer for range, material, outdoor weather rating, price range) and `VIEW` density switcher (2-col editorial / 3-col catalog / 4-col compact).
- Frameless product grid using `ShowcaseProductCard` (swatch selector, hover cutout-to-in-use swap, `PriceShimmer` + `CountUpPrice`). Filter/view changes animate cleanly via subtle stagger and `CipherText` count updates.

### 10.3 Category Landing Pages (`/showcase/categories/[slug]`)
Five dedicated Lujo-exact landing pages (`living`, `bedroom`, `outdoor`, `work-from-home`, `foyers`):
- Compact editorial masthead (`Living`, `Bedroom`, `Outdoor`, `Work from Home`, `Foyers`) with short curated description (`2` lines max) matching `product_category_selected_page.png`, optionally paired with a calm slim lifestyle strip.
- Horizontal uppercase sub-range tabs matching that category (e.g., on `Outdoor`: `ALL OUTDOOR`, `OUTDOOR LOUNGERS`, `OUTDOOR SOFAS`, `OUTDOOR LOUNGE CHAIRS`, `OUTDOOR TABLES`, `SWINGS`), synced to `?range=` URL search param so navbar mega-menu range clicks land pre-filtered!
- Right-side `FILTER` drawer + `VIEW` column toggle (`2` / `3` / `4` columns).
- Frameless product grid with hover lifestyle swaps, swatches, and `PriceShimmer`.

### 10.4 Product Detail Page (`/showcase/products/[id]`)
Matches `product_page_1.png` and `products_page_2.png`:
- **Top fold (3-column full-bleed strip):** Left = clean studio product angle on `#f3eee4`; Center = lifestyle in-use photo; Right = macro weave/fabric close-up. Responsive horizontal snap carousel on mobile.
- **Sticky bottom purchase bar:** Full-width `#fbf7ef` bar with `#e5dfd4` top border displaying product title (left), active material swatch chip + dropdown quick-switcher (center), and black pill `ADD TO CART · ₹XX,XXX` button (right) with `PriceShimmer` & `CountUpPrice`.
- **Lower 3-column editorial body:**
  - Left column: collection eyebrow, concise description, `PriceShimmer` + `CountUpPrice` `₹` price, crisp bullet list (key highlights), formatted dimensions (`L × B × H mm`), and `Pairs well with` compact cross-sell cards (showing card prices with `PriceShimmer`).
  - Center column: tall `#f3eee4` framed gallery card with top-left `PRODUCT` / `FABRIC` pill toggle switching between clean product cutout (updated live by selected swatch) and macro fabric/weave image.
  - Right column: material family underline tabs (e.g., `Boucle`, `Acrylic`, `Rope`), square swatch matrix grid (white circular check/dot on selected swatch matching `products_page_2.png`), decoded swatch name (`CipherText`), `Request a Sample` button (adds sample note or opens lightweight confirmation), optional variant toggle (e.g., finish/size/cushion fill), and accordion rows (`Dimensions`, `Materials & Care`, `Warranty`, `Delivery`).

### 10.5 About Page (`/showcase/about`)
- Calm editorial storytelling layout on `#fbf7ef`: hero statement + full-bleed `about-workshop.jpg`, brand craft story, material philosophy trio, live `factory-montage.mp4` loop (with Pause/Play button), key metrics strip (`CountUpNumber`), studio/showroom info, and `Explore Products` + `Contact Studio` CTAs.

### 10.6 Login / Sign-in Page (`/showcase/login`)
- Clean 2-column split on `#fbf7ef`: Left side shows full-bleed `login-editorial.jpg` with subtle `d'furn` wordmark; Right side houses a calm monochrome `Sign in` / `Create account` toggle (heading decodes via `CipherText`), minimal underline inputs, password visibility toggle, inline validation, and black pill submit button.
- Sets mock authenticated state in `ShowcaseContext` + `sessionStorage` (`name`, `email`, `savedSwatches`, `demoOrders`), notifies with `sonner` toast, and returns user cleanly to their previous `/showcase` route (or `/showcase`). Clearly notes that auth is a frontend preview until backend integration.

## 11. Left to the Builder

- Exact GSAP easing curves, ScrollTrigger scrub weights, and settle debounce timings so interactions feel crisp at 60fps.
- Specific copywriting, SKU names, swatch hexes, realistic Indian `₹` pricing, and `L × B × H mm` specs for the curated Bedroom, Work from Home, Foyers, and Living filler preview SKUs plus the `d2cCatalogEnrichment.ts` overlay covering the 81 Outdoor SKUs (zero em dashes).
- Exact `image-generator` prompts and visual consistency checks (using reference-image edits where supported so empty/furnished room pairs share matching perspective).
- Component decomposition within `src/components/showcase/d2c/` and unit/E2E verification scripts covering cipher decoding, loop wrap cooldown, category range mapping, pricing display rules, navbar hide/show hysteresis, and Playwright visual/smoke checks.
