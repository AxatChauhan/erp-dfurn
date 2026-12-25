const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('showcase layout loads approved SIL OFL fonts, white (#ffffff) + Dfurn orange (#ff7700) tokens, and intro skip script', () => {
  const layout = read('src/app/showcase/layout.tsx');
  assert.match(layout, /import \{ Plus_Jakarta_Sans, Outfit, JetBrains_Mono \} from 'next\/font\/google'/);
  assert.ok(!layout.includes('Geist'), 'unapproved Geist font should be removed');
  assert.match(layout, /d2cEffects\.css/);
  assert.match(layout, /dfurn_d2c_intro_seen/);

  const rootLayout = read('src/app/layout.tsx');
  assert.match(rootLayout, /import \{ Google_Sans, Google_Sans_Code \} from "next\/font\/google"/);

  const css = read('src/components/showcase/d2cEffects.css');
  assert.match(css, /--d2c-bg:\s*#ffffff/i);
  assert.match(css, /--d2c-orange:\s*#ff7700/i);
  assert.match(css, /\.df-price-shimmer/);
  assert.match(css, /\.df-nav-trailing-fade/);
  assert.match(css, /\.df-footer-trailing-fade/);
  assert.match(css, /\.df-wobble-prompt/);
  assert.ok(!css.includes('.df-fshad'), 'levitating product shadow should stay removed');
  assert.match(css, /\.df-swatch-ghost-out/);
  assert.match(css, /transition-behavior:\s*allow-discrete/);
  assert.match(css, /@starting-style/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('restored legacy D2C features are wired (StageCraftOverlay, CustomizeModal, ShowcaseMicroUI, logo.png)', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/components/showcase/StageCraftOverlay.tsx')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/components/showcase/CustomizeModal.tsx')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/components/showcase/ShowcaseMicroUI.tsx')), true);
  assert.match(read('src/components/showcase/ShowcaseContext.tsx'), /ShowcasePointer/);
  assert.match(read('src/components/showcase/ShowcasePointer.tsx'), /#FF7700/);
  assert.match(read('src/components/showcase/d2cEffects.css'), /df-pointer-click-burst/);

  assert.match(read('src/components/showcase/ShowcaseNavbar.tsx'), /\/logo\.png/);
  assert.match(read('src/components/showcase/ShowcaseNavbar.tsx'), /--d2c-nav-h/);
  assert.match(read('src/components/showcase/ShowcaseNavbar.tsx'), /RollingNumber/);
  assert.match(read('src/components/showcase/ShowcaseProductCard.tsx'), /CrossfadeProductImage/);
  assert.match(read('src/components/showcase/ShowcaseProductCard.tsx'), /bg-transparent/);
  assert.ok(!read('src/components/showcase/ShowcaseProductCard.tsx').includes('df-fshad'));
  assert.match(read('src/components/showcase/ProductDetailClient.tsx'), /StageCraftOverlay/);
  assert.match(read('src/components/showcase/ProductDetailClient.tsx'), /ProductDimensionsSection/);
  assert.match(read('src/components/showcase/ProductDetailClient.tsx'), /DrapedMaterialSample/);
  assert.match(read('src/components/showcase/QuoteBagDrawer.tsx'), /df-wobble-prompt/);
  assert.match(read('src/components/showcase/BestsellersSection.tsx'), /getBestsellerProducts\(3\)/);
  assert.match(read('src/components/showcase/ShowcaseClient.tsx'), /HomeSnapController/);
  for (const rel of [
    'src/components/showcase/CategoryAccordionSection.tsx',
    'src/components/showcase/BestsellersSection.tsx',
    'src/components/showcase/CraftProofReelSection.tsx',
    'src/components/showcase/BrandStoryAndSpacesSection.tsx',
    'src/components/showcase/CustomizationFlexSection.tsx',
    'src/components/showcase/ProcessJourneySection.tsx',
  ]) {
    assert.match(read(rel), /data-d2c-snap-section="true"/, `expected snap marker in ${rel}`);
  }
});

test('zero em dashes appear across D2C storefront components', () => {
  const files = [
    'src/components/showcase/ShowcaseNavbar.tsx',
    'src/components/showcase/SearchOverlay.tsx',
    'src/components/showcase/AccountSheet.tsx',
    'src/components/showcase/QuoteBagDrawer.tsx',
    'src/components/showcase/D2cFooter.tsx',
    'src/components/showcase/RoomWalkIntro.tsx',
    'src/components/showcase/ShowcaseProductCard.tsx',
    'src/components/showcase/ShowcasePointer.tsx',
    'src/components/showcase/DrapedMaterialSample.tsx',
    'src/components/showcase/ProductDimensionsSection.tsx',
    'src/components/showcase/CustomizeModal.tsx',
    'src/components/showcase/StageCraftOverlay.tsx',
    'src/components/showcase/RoomWipeHero.tsx',
    'src/components/showcase/CategoryAccordionSection.tsx',
    'src/components/showcase/BestsellersSection.tsx',
    'src/components/showcase/CraftProofReelSection.tsx',
    'src/components/showcase/BrandStoryAndSpacesSection.tsx',
    'src/components/showcase/PdpCraftPillarsSection.tsx',
    'src/components/showcase/ComponentWarrantyCard.tsx',
    'src/components/showcase/TrustPolicyModal.tsx',
    'src/components/showcase/CustomizationFlexSection.tsx',
    'src/components/showcase/ProcessJourneySection.tsx',
    'src/components/showcase/HomeSnapController.tsx',
    'src/components/showcase/d2cCustomizationOptions.ts',
    'src/components/showcase/ProductsCatalogClient.tsx',
    'src/components/showcase/CategoryLandingClient.tsx',
    'src/components/showcase/ProductDetailClient.tsx',
    'src/components/showcase/AboutClient.tsx',
    'src/components/showcase/LoginClient.tsx',
    'src/app/showcase/page.tsx',
    'src/app/showcase/products/page.tsx',
    'src/app/showcase/products/[id]/page.tsx',
    'src/app/showcase/categories/[slug]/page.tsx',
    'src/app/showcase/about/page.tsx',
    'src/app/showcase/login/page.tsx',
  ];

  for (const rel of files) {
    const src = read(rel);
    assert.ok(!src.includes('—'), `em dash found in ${rel}`);
  }
});

test('InfiniteLoopShell marks mirrored top band clone with aria-hidden and inert', () => {
  const src = read('src/components/showcase/InfiniteLoopShell.tsx');
  assert.match(src, /aria-hidden="true"/);
  assert.match(src, /data-d2c-loop-clone="true"/);
  assert.match(src, /inert/);
  assert.match(src, /shouldTriggerLoopWrap/);
});

test('pricing shimmer is strictly scoped to cards, search hits, PDP, sticky bar, customize modal, and cart', () => {
  const allowedPriceFiles = [
    'src/components/showcase/ShowcaseProductCard.tsx',
    'src/components/showcase/SearchOverlay.tsx',
    'src/components/showcase/ProductDetailClient.tsx',
    'src/components/showcase/QuoteBagDrawer.tsx',
    'src/components/showcase/CustomizeModal.tsx',
  ];
  for (const rel of allowedPriceFiles) {
    assert.match(read(rel), /CountUpPrice/, `expected CountUpPrice in ${rel}`);
  }

  const forbiddenPriceFiles = [
    'src/components/showcase/RoomWalkIntro.tsx',
    'src/components/showcase/RoomWipeHero.tsx',
    'src/components/showcase/CategoryAccordionSection.tsx',
    'src/components/showcase/CraftProofReelSection.tsx',
    'src/components/showcase/BrandStoryAndSpacesSection.tsx',
    'src/components/showcase/CustomizationFlexSection.tsx',
    'src/components/showcase/ProcessJourneySection.tsx',
    'src/components/showcase/HomeSnapController.tsx',
    'src/components/showcase/d2cCustomizationOptions.ts',
    'src/components/showcase/ShowcaseNavbar.tsx',
  ];
  for (const rel of forbiddenPriceFiles) {
    const src = read(rel);
    assert.ok(!src.includes('CountUpPrice'), `unexpected CountUpPrice in ${rel}`);
    assert.ok(!src.includes('df-price-shimmer'), `unexpected price shimmer in ${rel}`);
  }
});

test('auto-running motion components remove pause button clutter while keeping Skip intro', () => {
  assert.match(read('src/components/showcase/RoomWalkIntro.tsx'), /Skip intro/);
  assert.ok(!read('src/components/showcase/RoomWalkIntro.tsx').includes('Pause intro'));
  assert.ok(!read('src/components/showcase/CategoryAccordionSection.tsx').includes('d2c-accordion-pause'));
  assert.ok(!read('src/components/showcase/CustomizationFlexSection.tsx').includes('d2c-marquee-pause'));
  assert.ok(!read('src/components/showcase/AboutClient.tsx').includes('Pause workshop film'));

  const journeySrc = read('src/components/showcase/ProcessJourneySection.tsx');
  assert.match(journeySrc, /computeContinuousDoodleScroll/);
  assert.match(journeySrc, /data-d2c-continuous-zone="true"/);
  assert.match(journeySrc, /D2C_MEDIA\.journey/);
  assert.match(journeySrc, /Installed by Us/);
  assert.ok(!journeySrc.includes('Pause order journey film'));

  const custSrc = read('src/components/showcase/CustomizationFlexSection.tsx');
  assert.match(custSrc, /df-marquee-track/);
  assert.match(custSrc, /d2c-kinetic-bands/);
  assert.ok(!custSrc.includes('<Image') && !custSrc.includes('<img'), 'CustomizationFlexSection must use zero photos');

  const pdpSrc = read('src/components/showcase/ProductDetailClient.tsx');
  assert.match(pdpSrc, /df-carousel-marquee/);
  assert.match(pdpSrc, /WEAVE_ROPE_STYLES/);
  assert.match(pdpSrc, /d2c-pdp-related/);
  assert.ok(!pdpSrc.includes('d2c-pdp-carousel-pause'), 'PDP continuous carousel should have no pause button');
});

test('ShowcaseNavbar implements exact Lujo link set (Products, About, Search, Account, Cart) without extra bloat', () => {
  const src = read('src/components/showcase/ShowcaseNavbar.tsx');
  assert.match(src, />\s*Products\s*</);
  assert.match(src, />\s*About\s*</);
  assert.match(src, /aria-label="Search products"/);
  assert.match(src, /d2c-nav-account/);
  assert.match(src, /d2c-nav-cart/);
  assert.ok(!src.includes('Material Library'), 'unexpected extra Lujo link');
  assert.ok(!src.includes('United States: USD'), 'unexpected currency switcher');
});

test('review regressions stay fixed: checkout inline errors, filter Escape, swatch hover scope, reduced-motion video, ARIA tabpanels', () => {
  const bag = read('src/components/showcase/QuoteBagDrawer.tsx');
  assert.match(bag, /touched\.pincode/);
  assert.match(bag, /touched\.city/);
  assert.match(bag, /touched\.address/);

  const catalog = read('src/components/showcase/ProductsCatalogClient.tsx');
  assert.match(catalog, /e\.key === 'Escape'/);
  const category = read('src/components/showcase/CategoryLandingClient.tsx');
  assert.match(category, /e\.key === 'Escape'/);

  const card = read('src/components/showcase/ShowcaseProductCard.tsx');
  assert.match(card, /group\/media/);

  const about = read('src/components/showcase/AboutClient.tsx');
  assert.match(about, /prefers-reduced-motion/);

  const ctx = read('src/components/showcase/ShowcaseContext.tsx');
  assert.match(ctx, /usePathname/);
});

test('intro sofa piece asset has no cutout holes where side table and coffee table overlap', () => {
  const { execFileSync } = require('node:child_process');
  const script = [
    'from PIL import Image',
    'import numpy as np',
    'im = Image.open("public/showcase/d2c/intro/pieces/sofa.webp").convert("RGBA")',
    'assert im.size == (1344, 756), f"unexpected size {im.size}"',
    'a = np.array(im)[:, :, 3]',
    'left_arm = a[545:615, 120:175]',
    'assert (left_arm > 200).mean() > 0.70, f"left arm hole detected: {(left_arm > 200).mean():.2f}"',
    'center_hole = a[550:625, 405:565]',
    'assert (center_hole > 200).mean() > 0.75, f"front cushion hole detected: {(center_hole > 200).mean():.2f}"',
  ].join('\n');
  execFileSync('python', ['-c', script], { cwd: ROOT, stdio: 'pipe' });
});

test('RoomWalkIntro does not crop the sofa layer with a stage-wide inset clipPath', () => {
  const src = read('src/components/showcase/RoomWalkIntro.tsx');
  const sofaBlock = src.match(/gsap\.set\('\.ri-piece-sofa',\s*\{[\s\S]*?\}\);/);
  assert.ok(sofaBlock, 'expected .ri-piece-sofa gsap.set block');
  assert.ok(
    !sofaBlock[0].includes('clipPath'),
    'ri-piece-sofa should animate via opacity/transform/blur without stage-wide inset clipPath cropping'
  );
});
