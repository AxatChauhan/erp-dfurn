# D'furn 3D Chair Model & Scrollytelling Landing Page Plan (`/showcase/categories/outdoor-chairs`)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a sculptural multi-part 3D model of the D'furn **Kiya Woven Lounge Chair** (`public/models/kiya-woven-chair.glb`) and transform the **Outdoor Chairs** category page (`/showcase/categories/outdoor-chairs`) into a scroll-choreographed, full-bleed 3D product landing page modeled directly after `https://burger-site-steel-nine.vercel.app/` (`STACKED`), styled strictly with D'furn's theme palette and showcasing real D'furn chairs.

**Architecture:** Install `three`, `@types/three`, and `gsap`. Generate a multi-mesh binary `.glb` asset (`public/models/kiya-woven-chair.glb`) with 6 individually named anatomical sub-meshes (`part_01_glides` through `part_06_lumbar_pillow`) and dynamic PBR material slots so swatches recolor the 3D chair live. Mount one persistent fixed WebGL `<canvas>` (`Chair3DCanvas.tsx`) driven by GSAP `ScrollTrigger` across pinned Hero (`#top`), 6-layer Exploded Anatomy (`#build`), Horizontal Editions Gallery (`#menu`), Dispatch/Studio Schedule (`#hours`), and Cursor-Interactive Closing Stage (`#visit`), followed by the full 29-chair frameless catalog grid (`#collection`) and `FloatingFooterSection`.

**Tech Stack:** Next.js 16, React 19, TypeScript 5, Three.js (`GLTFLoader`, `GLTFExporter`, `RoomEnvironment`), GSAP + `ScrollTrigger`, `next/font/google` (`Archivo` + `Barlow Condensed`), Tailwind CSS v4.

---

## Global Constraints

- **Scope limited strictly to `outdoor-chairs`:** Only `/showcase/categories/outdoor-chairs` renders the bespoke 3D scrollytelling landing experience; the remaining 5 categories (`sofas`, `outdoor-sofas`, `outdoor-tables`, `swings`, `loungers`) stay on `CategoryLandingClient.tsx`.
- **D'furn Locked Theme Palette only:** `#FF7700` (Brand Orange), `#000000` / `#1C1B19` (Active Black / Deep Ink), `#333333` / `#2D2B27` (Deep Graphite), `#FAF8F5` / `#F2F0EB` (Warm Moonshell / Stone), `#B86330` (Warm Terracotta accent), `#FFFFFF` (Clean White), `#27AE60` (Confirmed Green). Never copy the reference site's crimson/teal/mustard food colors.
- **No em dashes (`\u2014` / `—`)** anywhere in user-facing copy, badges, or tooltips.
- **Full cleanup & resize safety:** Dispose Three.js geometries, materials, renderer, and `gsap.context()` / `ScrollTrigger` instances cleanly on route exit; refresh `ScrollTrigger` on viewport resize; bypass scroll locks cleanly under `prefers-reduced-motion: reduce`.
- **Preserve existing showcase integrations:** `ShowcaseNavbar` (with `Products` category dropdown and rolling Bag count), `CustomizeModal`, `QuoteBagDrawer`, `FloatingFooterSection`, and frameless `ShowcaseProductCard`s all continue working seamlessly.

## Review Focus

- **GLB Validity & Fallback:** `public/models/kiya-woven-chair.glb` must load cleanly via `GLTFLoader`, and `Chair3DCanvas` must include a direct procedural Three.js builder fallback + WebGL context guard so headless/software environments never fail with blank screens.
- **Zero-Conflict Scoped Styles:** Scoped `.df-chair-lp` CSS rules, `Archivo` + `Barlow Condensed` font CSS variables, and `.df-edge-wave` scalloped dividers must apply ONLY inside the Chairs landing view without altering ERP routes or other `/showcase` pages.
- **Interactive Controls & Origin Preservation:** Swatch switches in Hero/Menu update both the 3D chair PBR materials and `ShowcaseContext` `selectedSwatches['woven-chair']`; clicking `Book Free Design` or `Customize` still opens `QuoteBagDrawer` / `CustomizeModal` with origin-anchored transitions.
- **Mobile 390px Horizontal Overflow:** Diagonal X-crossed marquees, scalloped edges, rotating stamps, and pinned horizontal gallery must stay strictly clipped (`overflow-x-clip`) so `documentElement.scrollWidth <= window.innerWidth` on 390px mobile.

---

### Task 1: Dependencies & Scoped Typography (`package.json` & Font Setup)

**Files:**
- Modify: `package.json`
- Create: `src/components/showcase/chair3d/chairFonts.ts`

- [ ] **Step 1:** Install `three`, `@types/three`, and `gsap` (`npm install three gsap && npm install -D @types/three`).
- [ ] **Step 2:** Configure `Archivo` (`800`, `900`) and `Barlow Condensed` (`600`, `700`, `800`) via `next/font/google` in `chairFonts.ts` (`--font-chair-display`, `--font-chair-condensed`) so they apply strictly to the Chairs landing wrapper without affecting `RootLayout`.

---

### Task 2: Sculptural 6-Layer 3D Chair Builder & Binary `.glb` Generator

**Files:**
- Create: `src/components/showcase/chair3d/chairModelBuilder.ts`
- Create: `scripts/generate-chair-glb.mjs`
- Create: `public/models/kiya-woven-chair.glb`

- [ ] **Step 1:** Build `chairModelBuilder.ts` constructing a faithful 3D replica of **Kiya Woven Lounge Chair** (`64 × 62 × 78 cm`) with 6 named `THREE.Group` / `THREE.Mesh` layers and studio PBR materials:
  - `part_01_glides` (4 beveled nylon foot glides)
  - `part_02_legs` (4 splayed tubular legs with metallic-cane sheen)
  - `part_03_subframe` (seat perimeter ring, curved backrest rim, diagonal rear armrest struts)
  - `part_04_woven_shell` (U-curved wraparound wicker backrest/armrest shell + braided horizontal weave ribs & procedural bump map texture)
  - `part_05_seat_pad` (sculpted beveled seat cushion with perimeter welt piping)
  - `part_06_lumbar_pillow` (soft canted throw pillow resting against the curved back)
- [ ] **Step 2:** Export `CHAIR_ANATOMY_LAYERS` (exploded offsets, assembly order `01`–`06`, titles, and 1-line engineering copy) and `CHAIR_3D_SWATCH_PALETTES` (`Natural Cane + Ice Blue`, `Forest Rope + Cream`, `Espresso Wicker` mapped cleanly to frame/weave/cushion PBR hex colors).
- [ ] **Step 3:** Create and execute `scripts/generate-chair-glb.mjs` using `three/examples/jsm/exporters/GLTFExporter.js` (with Node `FileReader` polyfill) to write `public/models/kiya-woven-chair.glb` and verify its binary `glTF` header and size budget.

---

### Task 3: Single Persistent WebGL Canvas & GSAP ScrollTrigger Choreography (`Chair3DCanvas.tsx`)

**Files:**
- Create: `src/components/showcase/chair3d/Chair3DCanvas.tsx`
- Create: `src/components/showcase/chair3d/chairLanding.css`

- [ ] **Step 1:** Create `Chair3DCanvas.tsx` mounting a single fixed full-viewport Three.js `<canvas>` (`RoomEnvironment` studio reflections, warm key/rim/fill lighting, soft floor contact shadow disc) that loads `/models/kiya-woven-chair.glb` (falling back to `buildChairGroup()`), exposes interactive **drag-to-spin**, **click-to-explode/reassemble**, **cursor follow** in `#top` and `#visit`, smooth **PBR color tweening** when switching swatches, and **scroll-driven transforms** (`hero` centered -> `build` right-column plinth with 6-layer vertical assembly -> hidden/parked cleanly over `#menu`/`#hours` -> `visit` right-stage interactive orbit).
- [ ] **Step 2:** Create `chairLanding.css` implementing the exact reference visual primitives in D'furn's palette: preloader vertical color-stripe curtain, `.df-edge-wave` scalloped SVG/mask dividers, X-crossed infinite dual marquees, rotating circular badge & starburst motifs, split-character reveal classes, active tilted step cards, and full `@media (prefers-reduced-motion: reduce)` fallbacks.

---

### Task 4: Full-Bleed Chairs 3D Product Landing Page & Routing Integration

**Files:**
- Create: `src/components/showcase/chair3d/ChairCategoryLanding.tsx`
- Modify: `src/app/showcase/categories/[slug]/page.tsx`

- [ ] **Step 1:** Build `ChairCategoryLanding.tsx` matching every band of the reference site in D'furn's theme with real D'furn Chairs:
  - Preload `<link rel="preload" href="/models/kiya-woven-chair.glb" as="fetch" crossOrigin="anonymous" />` + `ShowcaseNavbar`
  - **Band 1 (`#top` Hero):** `#1C1B19` background, rotating radial starburst, giant `#FF7700` behind-chair **`WOVEN`** display title, live 3D Chair controls (`Drag to spin · Click to explode` + live 3D swatch selector updating Hero & `ShowcaseContext`), bottom-left tagline, scroll cue, and bottom-right dispatch/price pills.
  - **Band 2 (`Marquee`):** Crossed X-ribbons (`#FF7700` back ribbon & `#1C1B19` front ribbon) on `#FAF8F5`.
  - **Band 3 (`Editorial Definition`):** Giant `#FF7700` **`WOVEN`** dictionary block + rotating serrated `UV2000+ · 150 KG` badge.
  - **Band 4 (`#build` Pinned 6-Layer Anatomy):** Deep Graphite `#2D2B27` band with `ScrollTrigger` pinning (`4200px` track on desktop, stacked fallback on `< 900px` mobile), left 6-step interactive list with `#FF7700` progress bar + active tilted `#FAF8F5` card, synchronized with 3D mesh drop-in on the right.
  - **Band 5 (`#menu` Pinned Horizontal Chair Editions):** `#FF7700` band with `THE CHAIRS` watermark scrolling **6 real D'furn chairs** (`Kiya Woven Lounge Chair`, `Tara woven armchair`, `Teer lounge chair`, `Dori lounge chair`, `Raga armchair`, `Surkh rope chair`) horizontally with live `<CrossfadeProductImage>`, swatches, `Customize`, and `Add` actions.
  - **Band 6 (`#hours` Studio & Dispatch Schedule):** `#F2F0EB` band with rotating `#FF7700` `KHEDA MADE!` starburst and 4 ruled dispatch/studio rows.
  - **Band 7 (`#visit` Interactive 3D Finale):** `#1C1B19` band with `#FF7700` **`SIT IN ONE.`** headline, magnetic `BOOK FREE DESIGN` (`QuoteBagDrawer` origin trigger) and `ALL 29 CHAIRS` CTAs, paired with the interactive cursor-tracking/explodable 3D Chair stage.
  - **Band 8 (`#collection` + Footer):** Full 29-chair frameless searchable/sortable grid (`ShowcaseProductCard` with `<RollingNumber>` counts + cross-category rail) and `FloatingFooterSection`.
- [ ] **Step 2:** Update `src/app/showcase/categories/[slug]/page.tsx` so `slug === 'outdoor-chairs'` renders `<ChairCategoryLanding category={category} />` while the other 5 categories continue rendering `<CategoryLandingClient category={category} />`.

---

### Task 5: Verification Gate & Live Browser Inspection

**Files:**
- Update: `tests/showcase-d2c-ux.test.js`
- Update: `tests/e2e/showcase.spec.ts`

- [ ] **Step 1:** Add unit tests verifying `public/models/kiya-woven-chair.glb` exists (valid `glTF` magic header `0x46546C67`) and `CHAIR_ANATOMY_LAYERS` / `CHAIR_3D_SWATCH_PALETTES` integrity without em dashes.
- [ ] **Step 2:** Add E2E Playwright assertions for `/showcase/categories/outdoor-chairs` verifying the Three.js WebGL `<canvas>`, `#top`/`#build`/`#menu`/`#hours`/`#visit`/`#collection` bands, 3D swatch sync, click-to-explode toggle, 29-chair frameless grid, and zero horizontal overflow on 390px mobile.
- [ ] **Step 3:** Run `node --test tests/showcase-landing.test.js tests/showcase-d2c-ux.test.js`, `npx tsc --noEmit`, `npx eslint src/components/showcase src/app/showcase`, `npm run build`, Playwright E2E, and inspect live http://localhost:3000/showcase/categories/outdoor-chairs in the browser.
