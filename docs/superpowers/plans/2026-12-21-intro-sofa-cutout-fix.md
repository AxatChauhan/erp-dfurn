# Intro Sofa Cutout & Clipping Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the cut/chunked appearance of the curved olive sofa (and clean sibling piece fringe) during Beat 2–3 of the D2C `/showcase` welcome intro (`RoomWalkIntro`).

**Architecture:** Fix the two independent root causes identified during systematic debugging: (1) reconstruct the occluded left-arm and front-center cushion/base regions of `public/showcase/d2c/intro/pieces/sofa.webp` (keeping all visible pixels pixel-locked to `03-room-festive.jpg` while removing stray rug/wall fringe across `sofa.webp`, `coffee-table.webp`, and `vase.webp`), and (2) remove the erroneous full-stage `clipPath: 'inset(14% 16% 24% 16% ...)'` in `src/components/showcase/RoomWalkIntro.tsx` that slices off `x < 16%` and `y > 76%` of the sofa (`x: 8.7%..48.7%`, `y: 61.6%..85.2%`) during its reveal animation.

**Tech Stack:** Next.js 16, React 19, GSAP 3, Python (`PIL` + `numpy`), Nano Banana (`image-generator` subagent), Node `node:test`, Playwright.

**Spec:** Root-cause analysis derived directly from `src/components/showcase/RoomWalkIntro.tsx`, `public/showcase/d2c/intro/pieces/*.webp`, `public/showcase/d2c/intro/03-room-festive.jpg`, and the user's attached screenshot (`media_1797852087352_4b655daf.jpg`).

## Global Constraints

- Preserve exact `1344x756` canvas dimensions and pixel-locked registration against `public/showcase/d2c/intro/02-room-empty.jpg` and `public/showcase/d2c/intro/03-room-festive.jpg` so `.ri-room-furnished-lock` cross-fades seamlessly at `t = 3.4s`.
- Keep all assets and code strictly local (never run `git push`).
- Zero em dashes (`—`) anywhere in `src/components/showcase/` files (enforced by `tests/showcase-landing.test.js`).
- Respect `prefers-reduced-motion: reduce` and preserve existing pause/skip controls and accessibility attributes (`RoomWalkIntro.tsx`).

## Review Focus

- Sofa silhouette continuity at `t = 1.85s..2.50s` (before side table and coffee table arrive): no transparent holes where `side-table.webp` or `coffee-table.webp` sit.
- Left-arm and lower-front bounds (`x: 8.7%..16%`, `y: 76%..85.2%`) never clipped on narrow or desktop viewports during GSAP reveal.
- Clean alpha boundary on `sofa.webp`, `coffee-table.webp`, and `vase.webp` over `02-room-empty.jpg` and `rug.webp` (no rectangular wall blocks or jagged rug strips).
- Zero pixel shift when `.ri-room-furnished-lock` fades in `03-room-festive.jpg` at `t = 3.4s`.
- Automated regression test in `tests/showcase-landing.test.js` + `npm run verify` + Playwright visual check at Beat 2–3.

---

### Task 1: Reconstruct Clean, Unoccluded Intro Piece Assets (`sofa.webp`, `coffee-table.webp`, `vase.webp`)

**Files:**
- Modify: `public/showcase/d2c/intro/pieces/sofa.webp`
- Modify: `public/showcase/d2c/intro/pieces/coffee-table.webp`
- Modify: `public/showcase/d2c/intro/pieces/vase.webp`
- Test: `tests/showcase-landing.test.js` (asset integrity check)

**Interfaces:**
- Produces: `1344x756` RGBA WebP overlays at the exact paths mapped in `src/components/showcase/d2cMediaManifest.ts:13-19` (`D2C_MEDIA.intro.pieces`).

- [ ] **Step 1: Add asset integrity test in `tests/showcase-landing.test.js`**

Add a `node:test` case verifying `public/showcase/d2c/intro/pieces/sofa.webp` exists and has no interior alpha holes in the sofa cushion/arm region (we can invoke a short inline Python/PIL check or PNG/WebP inspection helper via `execFileSync('python', ...)` or test that `sofa.webp` meets minimum solid-pixel fill ratio across the sofa bounding box `x=[135..630], y=[485..625]`).

```js
test('intro sofa piece asset has no cutout holes where side table and coffee table overlap', () => {
  const { execFileSync } = require('node:child_process');
  const script = [
    'from PIL import Image',
    'import numpy as np',
    'im = Image.open("public/showcase/d2c/intro/pieces/sofa.webp").convert("RGBA")',
    'assert im.size == (1344, 756), f"unexpected size {im.size}"',
    'a = np.array(im)[:, :, 3]',
    '# Left arm region where side-table previously punched a bite (x=120..175, y=545..615)',
    'left_arm = a[545:615, 120:175]',
    'assert (left_arm > 200).mean() > 0.70, f"left arm hole detected: {(left_arm > 200).mean():.2f}"',
    '# Front center cushion/base where coffee-table previously punched a hole (x=405..565, y=550..625)',
    'center_hole = a[550:625, 405:565]',
    'assert (center_hole > 200).mean() > 0.75, f"front cushion hole detected: {(center_hole > 200).mean():.2f}"',
  ].join('\n');
  execFileSync('python', ['-c', script], { cwd: ROOT, stdio: 'pipe' });
});
```

- [ ] **Step 2: Run the new test to verify it fails on the current broken `sofa.webp`**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL with AssertionError (`left arm hole detected` / `front cushion hole detected`).

- [ ] **Step 3: Generate unoccluded sofa reconstruction reference via `image-generator` (Nano Banana)**

Invoke `image-generator` with `public/showcase/d2c/intro/03-room-festive.jpg` (cropped or full 16:9) asking it to remove ONLY the black marble side table on the left and the round travertine/oak coffee table in front of the sofa, completing the curved olive green boucle sofa's left arm, front seat cushions, and wooden legs seamlessly in the exact same position, lighting, and camera angle, while keeping the room walls, floor, and rug unchanged.

- [ ] **Step 4: Pixel-lock and cleanly alpha-mask `sofa.webp`, `coffee-table.webp`, and `vase.webp`**

Run a Python (`PIL` + `numpy`) processing script (temporary in scratch dir `<Artifact Directory Path>/scratch/`, never inside the repo) to:
1. Align & blend the reconstructed sofa pixels from Step 3 strictly inside the two occluded mask regions (left-arm bite and front-center coffee-table cutout) plus clean bottom wooden feet, while keeping all originally visible sofa pixels from `03-room-festive.jpg` 100% pixel-identical.
2. Clean the outer silhouette alpha mask of `sofa.webp` so no jagged woven-rug strips at the bottom or beige wall halo at the top remain, with smooth 1-2px edge feathering.
3. Clean outer silhouette fringe on `coffee-table.webp` (remove olive-green top rim artifact and rug sliver at bottom-right leg) and `vase.webp` (remove rectangular beige wall/shadow patches on the right side of the leaves and pot), preserving `1344x756` RGBA format and exact registration with `03-room-festive.jpg`.
4. Visually inspect all three updated `.webp` files and a composite preview (`02-room-empty.jpg` + `rug.webp` + `sofa.webp`) using `read_file` to confirm natural appearance.

- [ ] **Step 5: Run test to verify Step 1 passes**

Run: `node --test tests/showcase-landing.test.js`
Expected: PASS.

- [ ] **Step 6: Commit asset & test update**

```bash
git add public/showcase/d2c/intro/pieces/sofa.webp public/showcase/d2c/intro/pieces/coffee-table.webp public/showcase/d2c/intro/pieces/vase.webp tests/showcase-landing.test.js
git commit -m "fix(showcase): reconstruct unoccluded intro sofa piece and clean piece alpha masks"
```

---

### Task 2: Fix `.ri-piece-sofa` Reveal Clipping in `src/components/showcase/RoomWalkIntro.tsx`

**Files:**
- Modify: `src/components/showcase/RoomWalkIntro.tsx:146-153,250-264`
- Test: `tests/showcase-landing.test.js`

**Interfaces:**
- Consumes: `D2C_MEDIA.intro.pieces` from `src/components/showcase/d2cMediaManifest.ts:13-19`
- Produces: Unclipped `.ri-piece-sofa` GSAP reveal in `RoomWalkIntro` (`src/components/showcase/RoomWalkIntro.tsx:32`)

- [ ] **Step 1: Add regression test in `tests/showcase-landing.test.js`**

Add a test checking `src/components/showcase/RoomWalkIntro.tsx` does not apply a stage-wide `clipPath` inset to `.ri-piece-sofa` that crops inside the sofa's `[8.7%..48.7%, 61.6%..85.2%]` bounding box.

```js
test('RoomWalkIntro does not crop the sofa layer with a stage-wide inset clipPath', () => {
  const src = read('src/components/showcase/RoomWalkIntro.tsx');
  const sofaBlock = src.match(/gsap\.set\('\.ri-piece-sofa',\s*\{[\s\S]*?\}\);/);
  assert.ok(sofaBlock, 'expected .ri-piece-sofa gsap.set block');
  assert.ok(
    !sofaBlock[0].includes('clipPath'),
    'ri-piece-sofa should animate via opacity/transform/blur without stage-wide inset clipPath cropping'
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/showcase-landing.test.js`
Expected: FAIL (`ri-piece-sofa should animate via opacity/transform/blur without stage-wide inset clipPath cropping`).

- [ ] **Step 3: Update `.ri-piece-sofa` animation in `src/components/showcase/RoomWalkIntro.tsx`**

In `src/components/showcase/RoomWalkIntro.tsx`:
- Lines `146-153`: Remove `clipPath: 'inset(14% 16% 24% 16% round 40% 40% 10% 10%)'` from `gsap.set('.ri-piece-sofa', ...)` and keep `opacity: 0`, `y: -26`, `scale: 0.92`, `filter: 'blur(8px)'`, `transformOrigin: '29% 74%'`.
- Lines `252-264`: Remove `clipPath: 'inset(0% 0% 0% 0% round 0%)'` from `tl.to('.ri-piece-sofa', ...)` so only `opacity: 1, y: 0, scale: 1, filter: 'blur(0px)'` animate smoothly onto the rug without slicing the sofa's left arm or bottom base.
- Line `505`: Update `will-change-[transform,opacity,clip-path,filter]` on `.ri-piece-sofa` to `will-change-[transform,opacity,filter]`.

- [ ] **Step 4: Run tests to verify pass (including zero em-dash check)**

Run: `node --test tests/showcase-landing.test.js`
Expected: PASS.

- [ ] **Step 5: Commit `RoomWalkIntro.tsx` fix**

```bash
git add src/components/showcase/RoomWalkIntro.tsx tests/showcase-landing.test.js
git commit -m "fix(showcase): remove cropping clipPath on intro sofa reveal animation"
```

---

### Task 3: Full Typecheck, Build Verification, and Live Browser Visual Verification

**Files:**
- Verify: `src/components/showcase/RoomWalkIntro.tsx`
- Verify: `tests/e2e/showcase.spec.ts`

- [ ] **Step 1: Run project verification gate**

Run: `npm run verify; node --test tests/showcase-landing.test.js`
Expected: Exit code 0 (`prisma validate`, `tsc --noEmit`, and all `showcase-landing.test.js` assertions pass).

- [ ] **Step 2: Run Playwright E2E and capture mid-Beat-2/3 intro frame**

Start local Next.js server (if not already running) and run `npx playwright test tests/e2e/showcase.spec.ts`, plus verify a screenshot captured around `t = 2.0s..2.8s` (Beat `03 / 05`) via the `browser` subagent or Playwright script to visually confirm the curved olive sofa renders whole without cuts, holes, or fringe, and transitions cleanly into `03-room-festive.jpg`.
