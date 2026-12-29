# D'furn D2C Storefront Mobile-First, Motion Physics & Full-Stack Performance Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the entire `/showcase` D2C storefront mobile-first and suitable for every screen size (`320px` small phones through ultrawide desktops), keeping `RoomWalkIntro` and stripping `RoomWipeHero` to one category (`Living`) on phones, while delivering tactile arc/squash-and-stretch/follow-through motion physics, OKLCH brand tokens, single-CTA-per-frame clarity, live all-customization previews (`olive-sofa` & all products), debounced/paginated Elasticsearch-ready search, Redis caching, DB indexes, `after()` background jobs, and skeleton + optimistic UX.

**Architecture:** Pair SSR-safe viewport/pointer hooks (`usePhoneLayout`, `useCompactStageLayout`) and `oklch()` brand tokens with CSS `@container` queries, `dvh`/`svh` units, safe-area padding, and `44px` coarse-pointer hit areas. On the backend, add an Elasticsearch-ready paginated search API (`/api/showcase/search` with indexed Postgres fuzzy fallback when `ELASTICSEARCH_URL` is unset), a Redis/Upstash cache layer (`src/lib/d2c/cache.ts` with in-memory TTL+LRU fallback), DB indexes, N+1 batching (`createMany`), Next.js `after()` background jobs, AVIF/WebP image optimization, and browser `Cache-Control` headers. On the frontend, keep desktop `1280×720`/`1280×800` E2E invariants intact while adapting mobile home, PDP, sets, catalogs, cart, checkout, and drawers for thumb-zone efficiency.

**Tech Stack:** Next.js 16 (App Router, `after()`), React 19, TypeScript 5, Tailwind CSS v4, Prisma 5.20 + PostgreSQL, GSAP, Playwright, Node native test runner.

**Spec:** `docs/superpowers/specs/2026-12-29-d2c-mobile-responsive-design.md`

## Global Constraints

- Zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth`) down to `320px` viewport width; never mask overflow with `overflow-x: hidden` on `html`/`body`.
- Minimum `44×44px` hit areas on coarse pointers (`@media (pointer: coarse)`); `>= 16px` (`text-base sm:text-sm`) inputs on `< 640px`.
- Safe-area padding (`env(safe-area-inset-*)`) on fixed/edge bars and `scroll-padding-top`/`scroll-padding-bottom` clearance; `dvh`/`svh` instead of `vh`; `100%`/`100dvw` instead of `100vw`.
- One primary `#FF7700` CTA button per screen/frame; show shipping & GST-inclusive totals early; label all interactive icons; match Lucide `strokeWidth` to font weight (`1.55` regular, `1.9` semibold).
- Motion physics: `150–250ms` dropdowns, shorter exits (`~135–165ms`) than entries (`~190–240ms`), popovers start at `scale(0.95)`, arc trajectories, squash-and-stretch press feedback, `50ms` container-to-detail follow-through delay, `50ms` list/card row stagger, masked scroll edges, blurred `MorphIcon` swaps, pulse-to-confirm, in-place element expansion, rubberband past-edge resistance, mask/clip reveals, and focus staging—all respecting `prefers-reduced-motion: reduce`.
- Strictly no em dashes (`—`) in user-facing copy (use `–` or `·`), and strictly `L × B × H` (`B` = Breadth) for dimensions.
- Desktop E2E suite `tests/e2e/showcase.spec.ts` (`1280×720` / `1280×800`) must stay green.

## Review Focus

- **SSR hydration flash or mismatch on `usePhoneLayout`:** Server renders without `window.matchMedia`; reading `window` during initial render triggers hydration warnings or flashes the 5-room hero on phones. Owned by Task 1 & Task 4 (`useSyncExternalStore` returning `false` on server snapshot + Playwright `console.error` check).
- **Landscape phone (`844×390`, `pointer: coarse`) chrome overlap:** Width `844px >= 768px`, so width-only `md:` classes keep the 5-room hero rail, desktop navbar, or sticky PDP preview taller than `390px`. Owned by Task 1, Task 4, Task 6, Task 10 (`isPhoneViewport` matching `max-height <= 500 && coarsePointer`, `min-h-[600px]` height guard on sticky previews, verified in `844×390` Playwright spec).
- **Ultra-narrow `320×568` overflow & clipped forms:** Long names/SKUs, 4-col swatches, or inline input+button rows exceed `320px`. Owned by Task 8, Task 10, Task 12 (`@container`, `min-w-0`, wrapping rows, verified at `320×568`).
- **Touch-only hover traps (`ShowcaseProductCard`, `ShowcaseSetCard`, `StageCraftOverlay`):** On `(hover: none)`, room swaps, `"View set"`, and `hideHud` callout pins are unreachable. Owned by Task 8 & Task 9 (touch toggle pill, visible set badge, auto-visible touch pins + below-stage card, verified in touch Playwright test).
- **Elasticsearch / Redis optional environment resilience:** Local/CI environments without `ELASTICSEARCH_URL` or `REDIS_URL` must still serve fast debounced/paginated search and cached catalog reads without throwing or failing build. Owned by Task 2 (Postgres fuzzy fallback + in-memory TTL/LRU fallback tested in unit tests).

---

### Task 1: Responsive Hooks, Pure Viewport Rules, OKLCH Brand Tokens & Motion Physics CSS

**Files:**
- Modify: `src/components/showcase/d2cMotionUtils.ts`
- Create: `src/components/showcase/usePhoneLayout.ts`
- Modify: `src/components/showcase/d2cEffects.css`
- Modify: `src/app/globals.css`
- Modify: `tests/d2c-motion-utils.test.js`

**Interfaces:**
- Produces in `src/components/showcase/d2cMotionUtils.ts`:
  - `export const PHONE_MEDIA_QUERY = '(max-width: 767px), (max-height: 500px) and (pointer: coarse)';`
  - `export const COMPACT_STAGE_MEDIA_QUERY = '(max-width: 1023px), (max-height: 619px)';`
  - `export function isPhoneViewport(viewport: { width: number; height: number; coarsePointer?: boolean }): boolean`
  - `export function selectHeroRooms<T>(rooms: T[], isPhone: boolean): T[]`
- Produces in `src/components/showcase/usePhoneLayout.ts`:
  - `export function useMediaMatches(query: string, serverFallback?: boolean): boolean`
  - `export function usePhoneLayout(): boolean`
  - `export function useCompactStageLayout(): boolean`
  - `export function useDebouncedValue<T>(value: T, delayMs?: number): T`

- [ ] **Step 1: Write failing unit tests for viewport classification & hero room slicing**

Add to `tests/d2c-motion-utils.test.js`:
```js
test('isPhoneViewport detects portrait phones and coarse landscape phones while preserving tablets and desktops', () => {
  const { isPhoneViewport, selectHeroRooms } = require(utilsPath);
  assert.equal(isPhoneViewport({ width: 320, height: 568, coarsePointer: true }), true);
  assert.equal(isPhoneViewport({ width: 375, height: 812, coarsePointer: true }), true);
  assert.equal(isPhoneViewport({ width: 844, height: 390, coarsePointer: true }), true);
  assert.equal(isPhoneViewport({ width: 768, height: 1024, coarsePointer: true }), false);
  assert.equal(isPhoneViewport({ width: 1280, height: 720, coarsePointer: false }), false);

  const rooms = ['living', 'bedroom', 'outdoor', 'wfh', 'foyers'];
  assert.deepEqual(selectHeroRooms(rooms, true), ['living']);
  assert.deepEqual(selectHeroRooms(rooms, false), rooms);
});
```

- [ ] **Step 2: Run unit test to verify it fails**

Run: `node --test tests/d2c-motion-utils.test.js`
Expected: FAIL (`isPhoneViewport is not a function`).

- [ ] **Step 3: Implement viewport helpers in `d2cMotionUtils.ts` and SSR-safe hooks + `useDebouncedValue` in `usePhoneLayout.ts`**

Implement `PHONE_MEDIA_QUERY`, `COMPACT_STAGE_MEDIA_QUERY`, `isPhoneViewport`, `selectHeroRooms` in `d2cMotionUtils.ts`, and `useMediaMatches` (`useSyncExternalStore` with server snapshot `() => serverFallback`), `usePhoneLayout`, `useCompactStageLayout`, `useDebouncedValue` (`280ms` default) in `usePhoneLayout.ts`.

- [ ] **Step 4: Add OKLCH brand palette, safe-areas, `44px` touch rules, `16px` mobile inputs, `@container` & motion physics CSS**

Update `src/app/globals.css` (`scroll-padding-top`, `scroll-padding-bottom` clearance) and `src/components/showcase/d2cEffects.css`:
- **OKLCH Brand Palette (anchored to D'furn `#FF7700`):** Define `--d2c-orange: oklch(0.705 0.195 47)`, `--d2c-orange-hover: oklch(0.64 0.19 46)`, `--d2c-ink: oklch(0.185 0.006 75)`, `--d2c-ink-2: oklch(0.40 0.01 75)`, `--d2c-muted: oklch(0.54 0.012 75)`, `--d2c-surface: oklch(0.974 0.005 80)`, `--d2c-surface-deep: oklch(0.945 0.008 80)`, `--d2c-line: oklch(0.915 0.008 80)`, `--d2c-success: oklch(0.65 0.16 148)`, `--d2c-danger: oklch(0.60 0.21 25)` inside `.df-d2c-root` (with hex fallbacks declared immediately before for legacy parsers).
- **Motion Physics Tokens & Utility Classes:**
  - Dropdowns & popovers: `175ms`–`210ms` entry, shorter `140ms` exit, `@starting-style` starting at `scale(0.95)` (`--odx`, `--ody`) with curved arc easing (`df-arc-panel` using asymmetric X/Y transitions / subtle arc `translate3d` path).
  - Squash & stretch (`df-squash-press` on `:active` `scale(0.96, 1.03)` transitioning back through spring curve).
  - Follow-through (`df-follow-detail` with `transition-delay: 50ms` after outer container transitions).
  - `50ms` row/card stagger (`df-stagger-item` using `animation-delay: calc(min(var(--stagger-idx, 0), 8) * 50ms)`).
  - Masked scroll edges (`.df-mask-edges-x` using CSS `mask-image: linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)`).
  - Rubberband horizontal overscroll feedback (`.df-rubberband-x`) & skeleton shimmer (`.df-skeleton-pulse`).
  - Coarse `44px` hit targets, `16px` mobile inputs (`@media (max-width: 639px)`), `.df-safe-top`, `.df-safe-x`, `.df-pc-container` `@container` rules, and `prefers-reduced-motion: reduce` overrides.

- [ ] **Step 5: Run unit tests to verify pass**

Run: `node --test tests/d2c-motion-utils.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/showcase/d2cMotionUtils.ts src/components/showcase/usePhoneLayout.ts src/components/showcase/d2cEffects.css src/app/globals.css tests/d2c-motion-utils.test.js
git commit -m "feat(showcase): add OKLCH logo palette, motion physics tokens, and mobile viewport hooks"
```

---

### Task 2: Backend Search (Elasticsearch + Postgres), Redis Cache, N+1 Fixes, DB Indexes, Background Jobs (`after()`), Media/Cache Config & Dependency Audit

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `src/lib/d2c/cache.ts`
- Create: `src/lib/d2c/search-service.ts`
- Create: `src/app/api/showcase/search/route.ts`
- Modify: `src/lib/d2c/storefront-service.ts`
- Modify: `src/lib/d2c/checkout-service.ts`
- Modify: `src/app/api/showcase/cart/route.ts`
- Modify: `src/app/api/showcase/account/route.ts`
- Modify: `src/app/api/showcase/reviews/route.ts`
- Modify: `src/app/api/showcase/checkout/place-order/route.ts`
- Modify: `src/app/api/showcase/quote-request/route.ts`
- Modify: `src/app/api/showcase/support/route.ts`
- Modify: `src/app/api/showcase/dealer/route.ts`
- Modify: `next.config.ts`
- Modify: `package.json` (only if verified unused dependency exists)
- Create: `tests/d2c-search-cache.test.js`

**Interfaces:**
- Produces in `src/lib/d2c/cache.ts`:
  - `export async function cacheGetOrSet<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T>`
  - `export async function cacheInvalidatePrefixes(prefixes: string[]): Promise<void>`
- Produces in `src/lib/d2c/search-service.ts`:
  - `export interface D2cSearchParams { q?: string; space?: string; range?: string; material?: string; readyOnly?: boolean; minPrice?: number; maxPrice?: number; page?: number; limit?: number }`
  - `export interface D2cSearchResult { engine: 'elasticsearch' | 'postgres'; items: StorefrontProduct[]; total: number; page: number; limit: number; totalPages: number; hasMore: boolean }`
  - `export async function searchStorefrontProducts(params: D2cSearchParams): Promise<D2cSearchResult>`
  - `export async function syncProductToElasticsearch(product: StorefrontProduct): Promise<void>`
- Produces `GET /api/showcase/search?q=&space=&range=&material=&readyOnly=&minPrice=&maxPrice=&page=&limit=` returning `D2cSearchResult` with `Cache-Control: public, s-maxage=30, stale-while-revalidate=120`.

- [ ] **Step 1: Write failing unit tests for Redis/memory cache wrapper & paginated search ranking/fallback**

Create `tests/d2c-search-cache.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('cacheGetOrSet caches loader results in memory fallback and invalidates by prefix', async () => {
  const { cacheGetOrSet, cacheInvalidatePrefixes } = require(path.join(ROOT, 'src/lib/d2c/cache.ts'));
  let calls = 0;
  const loader = async () => {
    calls += 1;
    return { ok: true, count: calls };
  };
  const first = await cacheGetOrSet('d2c:test:1', 60, loader);
  const second = await cacheGetOrSet('d2c:test:1', 60, loader);
  assert.equal(calls, 1);
  assert.deepEqual(first, second);

  await cacheInvalidatePrefixes(['d2c:test:']);
  const third = await cacheGetOrSet('d2c:test:1', 60, loader);
  assert.equal(calls, 2);
  assert.equal(third.count, 2);
});

test('paginateSearchResults slices items cleanly and computes hasMore/totalPages', () => {
  const { paginateSearchItems } = require(path.join(ROOT, 'src/lib/d2c/search-service.ts'));
  const items = Array.from({ length: 15 }, (_, i) => ({ id: `p-${i}` }));
  const p1 = paginateSearchItems(items, 1, 6);
  assert.equal(p1.items.length, 6);
  assert.equal(p1.total, 15);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.hasMore, true);

  const p3 = paginateSearchItems(items, 3, 6);
  assert.equal(p3.items.length, 3);
  assert.equal(p3.hasMore, false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-search-cache.test.js`
Expected: FAIL (`Cannot find module .../src/lib/d2c/cache.ts`).

- [ ] **Step 3: Implement `src/lib/d2c/cache.ts`, `src/lib/d2c/search-service.ts`, and `GET /api/showcase/search`**

- `cache.ts`: Implement Redis/Upstash REST cache adapter (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` or `REDIS_URL` REST/HTTP bridge if configured) with automatic in-memory bounded LRU + TTL fallback, wiring `revalidateD2cTags()` in `storefront-service.ts` to also purge `d2c:` cache keys, and wrapping `getCachedCatalog`, `getCachedCms`, `getCachedSets` through `cacheGetOrSet`.
- `search-service.ts`: Implement `searchStorefrontProducts` querying Elasticsearch (`ELASTICSEARCH_URL` + optional `ELASTICSEARCH_API_KEY`, `_search` with `multi_match` fuzziness `AUTO`, filter clauses, `from`/`size` pagination, and `syncProductToElasticsearch` helper) and falling back cleanly to cached catalog + `filterProductsByQuery` (`searchUtils.ts`) + `paginateSearchItems` when `ELASTICSEARCH_URL` is unset.
- `src/app/api/showcase/search/route.ts`: Parse query params (`page` default 1, `limit` default 12 max 48), return JSON with `Cache-Control: public, s-maxage=30, stale-while-revalidate=120`.

- [ ] **Step 4: Fix N+1 queries, add DB indexes, parallelize queries, and offload slow tasks to `after()`**

- `prisma/schema.prisma`: Add `@@index([isPaused, bestsellerRank])` and `@@index([materialFamily])` on `D2cProduct`; `@@index([customerId, placedAt(sort: Desc)])` and `@@index([mobile, placedAt(sort: Desc)])` on `D2cOrder`; `@@index([slug])` on `D2cOrderLine`. Run `npx prisma validate` (and `npx prisma generate` if needed).
- `src/app/api/showcase/cart/route.ts`: Replace `for (const item of clean) { await tx.d2cCustomerCartItem.upsert(...) }` inside `$transaction` with deduplicated `tx.d2cCustomerCartItem.createMany({ data })` (eliminating N+1 queries).
- `src/lib/d2c/checkout-service.ts`: Parallelize `d2cSiteConfig.findUnique` and `d2cDeliveryTier.findMany` in `checkDeliveryForPincode` using `Promise.all`.
- Paginate `GET /api/showcase/account` (`?page=1&limit=10`, returning `ordersTotal`, `ordersPage`, `ordersHasMore`) and `GET /api/showcase/reviews` (`?page=1&limit=12`, returning `total`, `hasMore`, `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`).
- Offload non-blocking SMS/email notifications, analytics/audit side-effects in `/api/showcase/checkout/place-order`, `/api/showcase/quote-request`, `/api/showcase/support`, `/api/showcase/dealer`, and `/api/showcase/reviews` into Next.js `after(async () => { ... })` (`import { after } from 'next/server'`) so API responses return immediately!

- [ ] **Step 5: Enable AVIF/WebP, browser `Cache-Control` headers, verify self-hosted fonts & audit dependencies**

- `next.config.ts`: Add `formats: ['image/avif', 'image/webp']` under `images`, and add static asset browser caching headers (`Cache-Control: public, max-age=31536000, immutable` for `/_next/static/(.*)` and `public, max-age=86400, stale-while-revalidate=604800` for `/showcase/(.*).(png|jpg|jpeg|webp|avif|mp4|webm)`).
- Verify no external `fonts.googleapis.com` links exist (`next/font/google` self-hosts fonts at build time).
- Audit `package.json` dependencies across `src/`, `scripts/`, `tests/`, `prisma/` (`@types/qrcode` in `dependencies` -> move to `devDependencies` if only needed for TypeScript compilation, remove any genuinely unused package only after confirming `tsc --noEmit && npm run build` passes).

- [ ] **Step 6: Run tests & validation**

Run: `node --test tests/d2c-search-cache.test.js && npx prisma validate && npx tsc --noEmit`
Expected: PASS, 0 errors.

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma next.config.ts package.json src/lib/d2c/cache.ts src/lib/d2c/search-service.ts src/lib/d2c/storefront-service.ts src/lib/d2c/checkout-service.ts src/app/api/showcase/ tests/d2c-search-cache.test.js
git commit -m "feat(showcase): add Elastic/Postgres paginated search, Redis cache, DB indexes, N+1 fixes, and after() jobs"
```

---

### Task 3: Skeleton Loading Screens Across `/showcase/*`

**Files:**
- Create: `src/components/showcase/ShowcaseSkeletons.tsx`
- Create: `src/app/showcase/loading.tsx`
- Create: `src/app/showcase/products/loading.tsx`
- Create: `src/app/showcase/products/[id]/loading.tsx`
- Create: `src/app/showcase/categories/[slug]/loading.tsx`
- Create: `src/app/showcase/sets/loading.tsx`
- Create: `src/app/showcase/sets/[slug]/loading.tsx`
- Create: `src/app/showcase/account/loading.tsx`
- Create: `src/app/showcase/order/[id]/loading.tsx`

**Interfaces:**
- Produces in `src/components/showcase/ShowcaseSkeletons.tsx`: `HeroSkeleton`, `CatalogGridSkeleton`, `PdpSkeleton`, `DetailListSkeleton`.

- [ ] **Step 1: Build reusable responsive skeletons in `src/components/showcase/ShowcaseSkeletons.tsx` and wire route `loading.tsx` files**

Create layout-matched skeletons (`aria-busy="true"`, `aria-label="Loading content"`, using `.df-skeleton-pulse` with OKLCH warm neutrals `#f7f6f4` / `#eeece8`) for Hero, Catalog grid, PDP, Sets, Account, and Order routes so navigation never shows blank white flashes.

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit`
Expected: 0 TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/showcase/ShowcaseSkeletons.tsx src/app/showcase/**/loading.tsx src/app/showcase/loading.tsx
git commit -m "feat(showcase): add skeleton loading screens for all D2C storefront routes"
```

---

### Task 4: Intro (`RoomWalkIntro`), Single-Category Mobile Hero (`RoomWipeHero`), Snap & Loop Guards

**Files:**
- Modify: `src/components/showcase/RoomWalkIntro.tsx`
- Modify: `src/components/showcase/RoomWipeHero.tsx`
- Modify: `src/components/showcase/HomeSnapController.tsx`
- Modify: `src/components/showcase/InfiniteLoopShell.tsx`
- Modify: `tests/d2c-motion-utils.test.js`

**Interfaces:**
- Consumes: `usePhoneLayout`, `useCompactStageLayout` from `./usePhoneLayout`; `selectHeroRooms` from `./d2cMotionUtils`.
- Preserves test IDs: `d2c-intro-overlay`, `d2c-skip-intro`, `d2c-room-wipe-hero`, `d2c-hero-wipe-layer`, `d2c-hero-room-state`, `d2c-hero-furnished-pct`, `[data-d2c-loop-clone="true"]`.

- [ ] **Step 1: Add unit test verifying single-room wipe progress `0..1` in `tests/d2c-motion-utils.test.js`**

```js
test('single-category mobile hero maps scroll progress 0..1 cleanly onto room 0', () => {
  const { computeRoomWipeState } = require(utilsPath);
  assert.deepEqual(computeRoomWipeState(0, 1), { roomIndex: 0, wipeProgress: 0, roomTransitionProgress: 0 });
  assert.deepEqual(computeRoomWipeState(0.6, 1), { roomIndex: 0, wipeProgress: 0.6, roomTransitionProgress: 0 });
  assert.deepEqual(computeRoomWipeState(1, 1), { roomIndex: 0, wipeProgress: 1, roomTransitionProgress: 0 });
});
```

- [ ] **Step 2: Run unit test**

Run: `node --test tests/d2c-motion-utils.test.js`
Expected: PASS.

- [ ] **Step 3: Refine `RoomWalkIntro.tsx` for portrait/landscape phones & optimized images**

- Clamp `getCenterLogoTargetWidth()` (`Math.max(132, Math.min(236, Math.min(vw * 0.48, vh * 0.52)))`), safeguard `layoutStage()` horizontal focal centering on narrow/short screens, add safe-area bottom/left padding to `.ri-hud`, `min-h-[44px]` to `d2c-skip-intro` with `strokeWidth={1.75}`, and remove unnecessary `unoptimized` on piece PNGs so Next.js serves optimized AVIF/WebP cutouts.

- [ ] **Step 4: Strip `RoomWipeHero.tsx` to 1 category (`Living`) on phone screens (`usePhoneLayout`)**

- Derive `isPhone = usePhoneLayout()` and `rooms = selectHeroRooms(allRooms, isPhone)`.
- Set track `style={{ height: isPhone ? '165svh' : '${rooms.length * 105 + 100}svh' }}`.
- On `isPhone`: show `Living · Empty space` / `Living · Furnished`, add secondary `"All 5 rooms"` link scrolling to `#sec-categories`, hide right-edge rail (`!isPhone`), keep only ONE primary `#FF7700` CTA (`Explore Living`), lazy-load non-0 room images (`priority={idx === 0}`), and compact typography/padding for `320px` and `< 500px` landscape heights.
- Update `RoomWipeHeroTopMirror` cleanly.

- [ ] **Step 5: Disable mobile touch snap in `HomeSnapController.tsx` and mobile loop clone in `InfiniteLoopShell.tsx`**

- Guard `HomeSnapController` `onScroll` with `if (window.innerWidth < 1024 || compactLayout) return;`.
- In `InfiniteLoopShell`, disable wrap and omit `[data-d2c-loop-clone="true"]` on `compactLayout` (`< 1024px` or short height), rendering a `min-h-[44px]` `"Back to top"` button with `df-safe-bottom`.

- [ ] **Step 6: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/RoomWalkIntro.tsx src/components/showcase/RoomWipeHero.tsx src/components/showcase/HomeSnapController.tsx src/components/showcase/InfiniteLoopShell.tsx tests/d2c-motion-utils.test.js
git commit -m "feat(showcase): keep mobile intro, optimize images, and strip hero to single Living category on phones"
```

---

### Task 5: Home Post-Hero Sections & Footer Mobile Adaptation

**Files:**
- Modify: `src/components/showcase/CategoryAccordionSection.tsx`
- Modify: `src/components/showcase/BestsellersSection.tsx`
- Modify: `src/components/showcase/CraftProofReelSection.tsx`
- Modify: `src/components/showcase/BrandStoryAndSpacesSection.tsx`
- Modify: `src/components/showcase/CustomizationFlexSection.tsx`
- Modify: `src/components/showcase/ProcessJourneySection.tsx`
- Modify: `src/components/showcase/D2cFooter.tsx`

**Interfaces:**
- Consumes: `useCompactStageLayout` from `./usePhoneLayout`.
- Preserves test IDs: `d2c-category-accordion`, `d2c-bestsellers`, `d2c-craft-proof-reel`, `d2c-craft-proof-stage`, `d2c-brand-story-section`, `d2c-brand-story-stage`, `d2c-customization-section`, `d2c-kinetic-bands`, `d2c-process-journey`, `d2c-doodle-stage`, `d2c-journey-card`, `d2c-journey-progress`, `d2c-footer`, `d2c-replay-intro`, `d2c-footer-warranty-trigger`.

- [ ] **Step 1: Upgrade `CategoryAccordionSection.tsx` & `BestsellersSection.tsx` to masked-edge, rubberband horizontal snap rails on mobile**

- Apply `.df-mask-edges-x` and `.df-rubberband-x` on mobile horizontal snap carousels (`flex-[0_0_80vw] sm:flex-[0_0_46vw] snap-start`) with `50ms` card stagger (`--stagger-idx`) and lazy loading on images.

- [ ] **Step 2: Adapt `CraftProofReelSection.tsx`, `BrandStoryAndSpacesSection.tsx`, and `ProcessJourneySection.tsx` for `< 1024px` / short screens (`useCompactStageLayout`)**

- In compact mode (`< 1024px` or height `< 620px`): remove `260–280svh` scroll tracks and `min-h-[540px] overflow-hidden` clipping; render scrollable stage/chapter pills (`.df-mask-edges-x`), reveal media via clip-path masks with `50ms` follow-through on captions/badges, and ensure only one primary CTA per stage. Preserve desktop heights (`<= 720px` at `1280×720`) when `!compactLayout`.

- [ ] **Step 3: Tighten `CustomizationFlexSection.tsx` & `D2cFooter.tsx` (inline validation + autocomplete + safe-area)**

- `CustomizationFlexSection.tsx`: Responsive 3-column metrics (`clamp(1.2rem, 5vw, 2.2rem)`), `min-h-[44px]` button, `df-squash-press`.
- `D2cFooter.tsx`: `df-safe-bottom`, `autoComplete="email"` + live inline validation on `#d2c-footer-email`, `2-col` -> `4-col` links, matched icon stroke weights, and `min-h-[44px]` coarse targets.

- [ ] **Step 4: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/CategoryAccordionSection.tsx src/components/showcase/BestsellersSection.tsx src/components/showcase/CraftProofReelSection.tsx src/components/showcase/BrandStoryAndSpacesSection.tsx src/components/showcase/CustomizationFlexSection.tsx src/components/showcase/ProcessJourneySection.tsx src/components/showcase/D2cFooter.tsx
git commit -m "feat(showcase): adapt home sections with masked snap rails, follow-through, and footer validation"
```

---

### Task 6: Mobile Navigation Drawer & Header (`ShowcaseNavbar`)

**Files:**
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`

**Interfaces:**
- Consumes: `usePhoneLayout` from `./usePhoneLayout`.
- Preserves test IDs: `d2c-navbar`, `d2c-navbar-logo`, `d2c-nav-search`, `d2c-nav-account`, `d2c-nav-cart`, `d2c-mega-menu`, `#d2c-mobile-menu`.

- [ ] **Step 1: Label header icons, match stroke weights, support landscape phones, and build accordion mobile drawer**

- Use `isPhone = usePhoneLayout()` so `< 768px` AND coarse landscape phones (`max-height <= 500px`) use the mobile hamburger drawer instead of desktop mega-menu.
- Add concise visible micro-labels or accessible paired labels (`Search`, `Account`, `Cart`, `Menu` — compact label on `sm+` / clean `sr-only` + tooltip/label on `320px` so icons never crowd, with `min-h-[44px]` coarse hit areas and `strokeWidth={1.65}` matching font weight).
- Upgrade `#d2c-mobile-menu` to `h-[calc(100dvh-4rem)] overscroll-contain df-safe-bottom` with a quick-search button at top, expandable Room -> Sub-ranges accordions (50ms staggered rows, expanding in-place without swapping views), and `min-h-[44px]` bottom links; apply `180ms` entry / `140ms` exit & `50ms` follow-through on `d2c-mega-menu`.

- [ ] **Step 2: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/ShowcaseNavbar.tsx
git commit -m "feat(showcase): add labeled navbar icons, landscape mobile support, and staggered accordion drawer"
```

---

### Task 7: Global Drawers & Modals (Debounced Elastic Search in `SearchOverlay`, `QuoteBagDrawer`, `AccountSheet`, `CustomizeModal`, `FabricLibraryDrawer`, `TrustPolicyModal`)

**Files:**
- Modify: `src/components/showcase/SearchOverlay.tsx`
- Modify: `src/components/showcase/QuoteBagDrawer.tsx`
- Modify: `src/components/showcase/AccountSheet.tsx`
- Modify: `src/components/showcase/CustomizeModal.tsx`
- Modify: `src/components/showcase/FabricLibraryDrawer.tsx`
- Modify: `src/components/showcase/TrustPolicyModal.tsx`

**Interfaces:**
- Consumes: `useDebouncedValue` from `./usePhoneLayout`; `GET /api/showcase/search` from Task 2.
- Preserves test IDs: `d2c-search-overlay`, `d2c-cart-drawer`, `d2c-cart-remove-0`, `d2c-cart-delete-confirm`, `d2c-cart-cancel-remove`, `d2c-bag-online-checkout`, `d2c-account-sheet`, `d2c-customize-modal`, `d2c-fabric-drawer`, `d2c-trust-policy-modal`.

- [ ] **Step 1: Wire `SearchOverlay.tsx` to debounced `280ms` `/api/showcase/search` with skeleton, pagination & `0.95` arc entry**

- Debounce `searchQuery` via `useDebouncedValue(searchQuery, 280)` so keystrokes never hammer the server.
- Query `/api/showcase/search?q=...&page=1&limit=8` with `AbortController` (rendering inline `.df-skeleton-pulse` cards while fetching, and a `"Load more"` button if `hasMore` is true, falling back cleanly to `filterProductsByQuery` if offline/error).
- Start overlay at `scale(0.95)`, `200ms` entry / `140ms` exit, `50ms` staggered result cards (`df-stagger-item`), `text-base sm:text-[22px]` input with `autoComplete="off"`, labeled Close/Clear buttons (`min-h-[44px]`).

- [ ] **Step 2: Upgrade `QuoteBagDrawer.tsx` (early shipping + totals, inline validation, autocomplete, smart defaults, one primary CTA)**

- Display shipping threshold progress (`Free delivery above ₹50,000` or `₹2,500 standard delivery`) + GST-inclusive Grand Total right in the sticky bag header & sticky footer (`df-safe-bottom`), with **one** `#FF7700` primary CTA (`d2c-bag-online-checkout` or `"Submit quote"`).
- Add live `onBlur`/`onChange` inline validation on Quote Request fields, HTML `autoComplete` (`name`, `tel`, `email`, `postal-code`, `address-level2`, `address-level1`, `street-address`), smart defaults (auto-populate `city`/`state` when a 6-digit pincode suggestion matches, pre-fill signed-in `user`), labeled `Remove` / `-` / `+` buttons (`44px` on touch), and `overscroll-contain`.

- [ ] **Step 3: Upgrade `FabricLibraryDrawer.tsx`, `CustomizeModal.tsx`, `AccountSheet.tsx`, and `TrustPolicyModal.tsx`**

- `FabricLibraryDrawer`: Mobile bottom sheet (`items-end md:items-center`, `h-[94dvh] md:h-[min(92svh,700px)]`, `overscroll-contain`), compact horizontal `h-24` live preview header on `< md` so 17 fabric books get `>= 65%` scroll height, `text-base md:text-[12.5px]` search, single `#FF7700` `"Done"` CTA, `df-squash-press` swatches.
- `CustomizeModal`, `AccountSheet`, `TrustPolicyModal`: Mobile bottom/full sheets with `scale(0.95)` origin entry, `50ms` follow-through on inner specs, `overscroll-contain`, `df-safe-bottom`, and single `#FF7700` primary CTA per view.

- [ ] **Step 4: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/SearchOverlay.tsx src/components/showcase/QuoteBagDrawer.tsx src/components/showcase/AccountSheet.tsx src/components/showcase/CustomizeModal.tsx src/components/showcase/FabricLibraryDrawer.tsx src/components/showcase/TrustPolicyModal.tsx
git commit -m "feat(showcase): wire debounced search API, early totals, inline validation, and mobile sheets"
```

---

### Task 8: Product & Set Cards + Paginated Catalog Grids (`ShowcaseProductCard`, `ShowcaseSetCard`, `ProductsCatalogClient`, `CategoryLandingClient`, `SetsCatalogClient`)

**Files:**
- Modify: `src/components/showcase/ShowcaseProductCard.tsx`
- Modify: `src/components/showcase/ShowcaseSetCard.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Modify: `src/components/showcase/CategoryLandingClient.tsx`
- Modify: `src/components/showcase/SetsCatalogClient.tsx`

**Interfaces:**
- Consumes: `useDebouncedValue` from `./usePhoneLayout`; `GET /api/showcase/search` from Task 2.
- Preserves test IDs: `product-card-<id>`, `product-lifestyle-<id>`, `product-ready-<id>`, `set-card-<slug>`, `d2c-products-grid`, `d2c-filter-toggle`.

- [ ] **Step 1: Memoize `ShowcaseProductCard.tsx` & `ShowcaseSetCard.tsx` (`React.memo`), add `@container` + labeled touch buttons**

- Wrap `ShowcaseProductCard` and `ShowcaseSetCard` in `React.memo` to prevent unnecessary rerenders when sibling filters/swatches change.
- In `ShowcaseProductCard`: wrap in `.df-pc-container`, add `50ms` stagger via `staggerIndex`, add `df-follow-detail` (`50ms` delay) on meta/price, add a touch-only labeled `"Room"`/`"Studio"` toggle button (`[@media(hover:hover)]:hidden`) using blurred `MorphIcon` + `df-squash-press`, label `Customize` icon (`sr-only` + tooltip / compact label), use `pulse-to-confirm` on `Add` -> `Added`, and lazy-load card images (`loading="lazy"`).
- In `ShowcaseSetCard`: make `"View set"` pill visible on `@media (hover: none)` at rest, lazy-load set images.

- [ ] **Step 2: Add debounced/paginated search + 1-col / 2-col mobile density + Filter bottom sheet in Catalogs**

- `ProductsCatalogClient`: Add debounced (`280ms`) search input inside the catalog toolbar/filter with `/api/showcase/search` pagination (`"Load more"` button + skeleton cards when paging, seamlessly compatible with initial SSR catalog items for instant 0ms first page), `sm:hidden` `1 col` / `2 col` labeled toggle buttons, and bottom-sheet Filter modal (`df-safe-bottom`, `44px` chips, single `#FF7700` `"Apply"` CTA).
- `CategoryLandingClient` & `SetsCatalogClient`: Add `sm:hidden` `1 col` / `2 col` density toggle (in Category) and `.df-mask-edges-x` sticky tab bars down to `320px`.

- [ ] **Step 3: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/ShowcaseProductCard.tsx src/components/showcase/ShowcaseSetCard.tsx src/components/showcase/ProductsCatalogClient.tsx src/components/showcase/CategoryLandingClient.tsx src/components/showcase/SetsCatalogClient.tsx
git commit -m "feat(showcase): memoize cards, add container queries, touch toggles, and paginated catalog search"
```

---

### Task 9: Touch-First `StageCraftOverlay` & Below-Stage Mobile Card Slot

**Files:**
- Modify: `src/components/showcase/StageCraftOverlay.tsx`
- Modify: `src/components/showcase/StageCraftOverlay.css`

**Interfaces:**
- Produces in `src/components/showcase/StageCraftOverlay.tsx`: `export function StageCraftMobileCard(...)` for rendering active callout details below `< 640px` stages.
- Preserves test IDs: `sco-node-<id>`.

- [ ] **Step 1: Update `StageCraftOverlay.tsx` & `StageCraftOverlay.css`**

- Auto-show callout dots on touch (`(hover: none), (pointer: coarse)`) when `hideHud` is `true`; toggle/select on dot tap; clear on stage tap.
- Hide `.sco-line` & `.sco-glass` inside `.sco-root` on `@media (max-width: 639px)` and render `StageCraftMobileCard` cleanly below the stage on `< sm` (`sm:hidden`, starting at `scale(0.95)` with `50ms` follow-through).
- Expand `.sco-dot-btn` and `.sco-pill` to `44px` hit areas on `@media (pointer: coarse)` with labeled HUD pills.

- [ ] **Step 2: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/StageCraftOverlay.tsx src/components/showcase/StageCraftOverlay.css
git commit -m "feat(showcase): enable touch pins and below-stage callout card in StageCraftOverlay"
```

---

### Task 10: Product Detail Page Live All-Customization Preview (`olive-sofa` & All Products) & Mobile Re-Architecture

**Files:**
- Modify: `src/components/showcase/LiveProductPreview.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/PdpCraftPillarsSection.tsx`
- Modify: `src/components/showcase/ProductDimensionsSection.tsx`
- Modify: `src/components/showcase/ProductReviewsAndWishlist.tsx`

**Interfaces:**
- Consumes: `useCompactStageLayout` from `./usePhoneLayout`; `StageCraftMobileCard` from `./StageCraftOverlay`.
- Preserves all existing PDP test IDs; adds `d2c-pdp-mobile-bottom-bar`.

- [ ] **Step 1: Enhance `LiveProductPreview.tsx` to visually preview ALL customizations live (anchored on `olive-sofa`)**

- Ensure `LiveProductPreview` visually reflects every active configurator choice simultaneously:
  - Size silhouette scale (`2s`, `3s`, `4s`, `l`) + `olive-sofa-l.jpg` sectional image + Left/Right mirror flip.
  - Studio swatch cutout (`Moss Olive Boucle`, `Oatmeal Linen`, `Warm Terracotta`, `Charcoal Weave`), 17-book catalogue SVG luminance dye, and Own-Fabric calico weave overlay.
  - Live **Plinth/Frame & Cushion Core visual preview strip/badge** inside the preview frame (`activeFrame.hex` timber/powder-coat finish chip + `cushionFeel.comfortFirmness` firmness indicator + active `L × B × H mm` readout) so changing Timber/Plinth or Seat Feel updates the preview visibly right away!

- [ ] **Step 2: Re-architect `ProductDetailClient.tsx` for mobile sticky preview, single primary CTA per frame, early shipping/total, and labeled controls**

- **Gallery (`d2c-pdp-carousel`):** `h-[44dvh] min-h-[240px] max-h-[360px] lg:h-[calc(100dvh-4rem)] lg:max-h-none`, visible prev/next/dot buttons on touch (`[@media(hover:none)]:opacity-100`) with `aria-label` + clean visual labels, `priority={idx === 0}` only for slide 0 (lazy-load off-screen slides).
- **One Primary CTA per Frame + Pinned Mobile Bottom Bar:**
  - Keep `d2c-pdp-sticky-bar` `hidden lg:block` so mobile/tablet only has `d2c-pdp-mobile-bottom-bar` (`lg:hidden fixed inset-x-0 bottom-0 z-40 df-safe-bottom`) with live configured price + free/standard shipping indicator + `"Customize"` jump + single `#FF7700` `"Add to cart"` button (`min-h-[44px]`, `df-squash-press`).
  - Inside the right-hand Configurator Card footer, keep the button charcoal (`bg-[#141311] hover:bg-[#FF7700]`) on `lg+` (or `hidden lg:flex` since the bottom bar pins `#FF7700` on `< lg`, and `d2c-pdp-sticky-bar` holds the `#FF7700` CTA on `lg+`), guaranteeing **strictly one `#FF7700` primary CTA per viewport frame**!
- **Early Shipping & GST Transparency:** Right below the PDP price line (and inside `d2c-pdp-mobile-bottom-bar`), explicitly show `Incl. 18% GST · Free room delivery above ₹50,000 (₹2,500 below)` (`Free delivery` badge dynamically when `configuredPriceInr >= 50000`).
- **Sticky Preview on `< lg` (`min-height: 600px` guard):** Place concise header above, then sticky Center Preview (`[@media(min-height:600px)]:sticky [@media(min-height:600px)]:top-[var(--d2c-nav-h,64px)] lg:sticky` `h-[30dvh] min-h-[190px] max-h-[260px] z-30`) + `<StageCraftMobileCard />` directly above the linear 1-2-3 Configurator Card; render `"Pairs well with"` below the configurator on `< lg`, while keeping exact 3-column `lg:grid lg:grid-cols-12` on `lg+`.
- **Inline Pincode Validation & Smart Defaults:** Validate 6-digit Indian pincode live on input (`^[1-8]\d{5}$`) with `inputMode="numeric"`, `autoComplete="postal-code"`, `text-base sm:text-[13px]`, and `df-pulse-confirm` when serviceable.

- [ ] **Step 3: Adapt `PdpCraftPillarsSection.tsx`, `ProductDimensionsSection.tsx`, and `ProductReviewsAndWishlist.tsx` (parallel + optimistic)**

- `PdpCraftPillarsSection`: Static compact layout on `useCompactStageLayout()`.
- `ProductDimensionsSection`: Auto height on `< lg`, `L × B × H` schematics scaled to `320px`.
- `ProductReviewsAndWishlist`: Parallelize initial `reviews` + `wishlist` requests (`Promise.all`), update wishlist **optimistically** (with `MorphIcon` + `df-pulse-confirm` and error rollback), add inline skeleton while reviews load, and paginate (`"Show more reviews"`).

- [ ] **Step 4: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/LiveProductPreview.tsx src/components/showcase/ProductDetailClient.tsx src/components/showcase/PdpCraftPillarsSection.tsx src/components/showcase/ProductDimensionsSection.tsx src/components/showcase/ProductReviewsAndWishlist.tsx
git commit -m "feat(showcase): re-architect PDP with live all-option preview, single primary CTA, early shipping, and optimistic wishlist"
```

---

### Task 11: Set Detail Page Mobile Adaptation (`SetDetailClient`)

**Files:**
- Modify: `src/components/showcase/SetDetailClient.tsx`

**Interfaces:**
- Consumes: `StageCraftMobileCard` from `./StageCraftOverlay`.
- Preserves test IDs: `live-set-recolor-stage`, `live-set-finish-mixer`, `stage-swatch-*`, `sco-node-*`.

- [ ] **Step 1: Adapt `SetDetailClient.tsx` for mobile sticky preview, single primary CTA, below-stage callouts & early delivery summary**

- Keep `LiveSetStage` sticky on `< lg` only when viewport height `>= 600px` (`[@media(min-height:600px)]:sticky [@media(min-height:600px)]:top-[calc(var(--d2c-nav-h,64px)+0.5rem)] lg:sticky lg:top-24 z-20`), render `<StageCraftMobileCard />` below the stage on `< sm`, expand swatch buttons (`w-9 h-9 sm:w-6 sm:h-6`), show shipping + GST summary in the price box, use one `#FF7700` primary CTA (`Add complete set` in mobile sticky bottom bar `lg:hidden df-safe-bottom`, charcoal secondary `"View cart"`), and add `pb-24 lg:pb-0`.

- [ ] **Step 2: Run typecheck & commit**

Run: `npx tsc --noEmit`
Expected: 0 errors.
```bash
git add src/components/showcase/SetDetailClient.tsx
git commit -m "feat(showcase): adapt SetDetailClient for mobile sticky preview, touch callouts, and single CTA"
```

---

### Task 12: Cart, Checkout, Pay, Order, Account, Login & Content Pages

**Files:**
- Modify: `src/app/showcase/cart/page.tsx`
- Modify: `src/components/showcase/CheckoutClient.tsx`
- Modify: `src/app/showcase/checkout/pay/page.tsx`
- Modify: `src/app/showcase/order/[id]/page.tsx`
- Modify: `src/components/showcase/AccountDashboardClient.tsx`
- Modify: `src/components/showcase/LoginClient.tsx`
- Modify: `src/components/showcase/AboutClient.tsx`
- Modify: `src/app/showcase/help/page.tsx`
- Modify: `src/app/showcase/dealer/page.tsx`
- Modify: `src/app/showcase/policies/page.tsx`
- Modify: `src/app/showcase/policies/[slug]/page.tsx`

**Interfaces:**
- Preserves test IDs: `d2c-checkout-pincode`, `d2c-checkout-place-order`, `d2c-sandbox-pay-success`, `d2c-order-tracking-id`, `d2c-login-mobile`, `d2c-login-submit`, `d2c-login-otp`, `d2c-verify-otp-submit`.

- [ ] **Step 1: Upgrade `cart/page.tsx` & `CheckoutClient.tsx`**

- `cart/page.tsx`: `flex-col sm:flex-row` item rows, labeled Qty/Remove buttons (`44px`), early shipping/GST threshold bar, single `#FF7700` CTA (`"Proceed to Checkout"`), mobile bottom sticky bar (`lg:hidden df-safe-bottom`).
- `CheckoutClient.tsx`:
  - Collapsible mobile `"Order Summary"` accordion at very top (`lg:hidden`) showing items total, shipping fee / free shipping, GST, and total upfront before scrolling.
  - Real-time inline field validation (`name`, `mobile`, `email`, `buyerGstin`, `line1`, `city`, `pincode`), full HTML `autoComplete` tokens (`name`, `tel`, `email`, `postal-code`, `street-address`, `address-level2`, `address-level1`, `one-time-code`), smart defaults (auto-apply default saved address on load, auto-fill city/state from pincode suggestions, auto-select earliest slot, `hasLift: true`), inline skeleton during pricing preview fetch, single `#FF7700` CTA (`"Continue to Payment"` in bottom sticky bar on `< lg`, sidebar on `lg+`).

- [ ] **Step 2: Upgrade `AccountDashboardClient.tsx`, `LoginClient.tsx`, `order/[id]/page.tsx`, `checkout/pay/page.tsx`**

- `AccountDashboardClient.tsx`: Run `/api/showcase/account` and `/api/showcase/wishlist` in `Promise.all`, add paginated `"Load older orders"` (`page`), optimistic UI updates for wishlist removal & marketing/WhatsApp toggle switches (with rollback on error), inline skeletons while loading, `320px`-safe layouts, `text-base sm:text-sm` inputs, `44px` buttons.
- `LoginClient.tsx`: Mobile editorial header card, `autoComplete="tel"` / `autoComplete="one-time-code"`, inline mobile/OTP validation, `16px` mobile inputs, `44px` submit button.
- `order/[id]/page.tsx` & `checkout/pay/page.tsx`: Responsive header stacking, `min-h-[44px]` actions, inline skeleton state while loading order timeline.

- [ ] **Step 3: Upgrade `AboutClient.tsx`, `help/page.tsx`, `dealer/page.tsx`, `policies/page.tsx`, `policies/[slug]/page.tsx`**

- Add inline field validation + `autoComplete` on `help` & `dealer` forms, `16px` mobile inputs, `44px` topic chips, lazy-load below-fold images/video, and ensure `320px` overflow-free typography/gutters (`px-4 sm:px-8 lg:px-12`).

- [ ] **Step 4: Run build & type gates**

Run: `npx prisma validate && npx tsc --noEmit && npm run build`
Expected: All exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/app/showcase/ src/components/showcase/CheckoutClient.tsx src/components/showcase/AccountDashboardClient.tsx src/components/showcase/LoginClient.tsx src/components/showcase/AboutClient.tsx
git commit -m "feat(showcase): add early totals, inline validation, autocomplete, parallel/optimistic loads, and mobile checkout/account UX"
```

---

### Task 13: Multi-Viewport Playwright Matrix & Full Verification Gate

**Files:**
- Create: `tests/e2e/showcase-responsive.spec.ts`

**Interfaces:**
- Verifies all 5 Review Focus items and user requirements across `320×568`, `375×812` (touch), `844×390` (landscape touch), `768×1024`, and `1280×720`.

- [ ] **Step 1: Write `tests/e2e/showcase-responsive.spec.ts`**

Verify:
1. Zero React hydration console errors & `scrollWidth <= innerWidth` across `/showcase`, `/showcase/products`, `/showcase/products/olive-sofa`, `/showcase/sets/serene-living-ensemble`, `/showcase/cart`, `/showcase/checkout` at `320×568`, `375×812`, `844×390`, `768×1024`, `1280×720`.
2. `RoomWalkIntro` displays and skips cleanly on mobile; `RoomWipeHero` strips to 1 category (`Living`) on `375×812` and `844×390` (no `01 / 05`, track `<= 2 * vh`, no `InfiniteLoopShell` clone) while showing 5 rooms on `768×1024` & `1280×720`.
3. Touch affordances (`hasTouch: true` at `375×812`): `ShowcaseProductCard` `"Room"` toggle works, `ShowcaseSetCard` `"View set"` pill visible at rest, `StageCraftOverlay` touch pins open below-stage card on `/showcase/sets/serene-living-ensemble`.
4. `olive-sofa` PDP at `375×812` & `844×390`: sticky preview sticks at `375×812` and unsticks at `844×390`; changing size (`l`), chaise (`right`), swatch, frame finish, and cushion feel updates live preview & early shipping/total; `d2c-pdp-sticky-bar` hidden on `< lg`; `d2c-pdp-mobile-bottom-bar` pinned & doesn't hide footer at scroll bottom.
5. Debounced search in `SearchOverlay` fires `/api/showcase/search` once after pause (not on every letter); `CheckoutClient` shows early summary accordion & inline validation error on blur; navbar opens Room accordions.

- [ ] **Step 2: Run full test & build verification suite**

Run:
- `node --test tests/d2c-motion-utils.test.js tests/d2c-search-cache.test.js tests/showcase-d2c-ux.test.js`
- `npx playwright test tests/e2e/showcase.spec.ts tests/e2e/showcase-responsive.spec.ts`
- `npx prisma validate && npx tsc --noEmit && npm run build`

Expected: All unit tests, desktop showcase E2E, responsive matrix E2E, Prisma validate, TypeScript check, and Next.js production build pass with 0 errors.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/showcase-responsive.spec.ts
git commit -m "test(showcase): add multi-viewport responsive, touch, search, and motion verification suite"
```
