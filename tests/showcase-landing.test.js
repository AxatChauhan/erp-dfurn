const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('showcase layout loads Geist font, #fbf7ef tokens, and D2C intro skip script', () => {
  const layout = read('src/app/showcase/layout.tsx');
  assert.match(layout, /import \{ Geist \} from 'next\/font\/google'/);
  assert.match(layout, /d2cEffects\.css/);
  assert.match(layout, /dfurn_d2c_intro_seen/);

  const css = read('src/components/showcase/d2cEffects.css');
  assert.match(css, /--d2c-bg:\s*#fbf7ef/i);
  assert.match(css, /--d2c-ink:\s*#141311/i);
  assert.match(css, /\.df-price-shimmer/);
  assert.match(css, /transition-behavior:\s*allow-discrete/);
  assert.match(css, /@starting-style/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('retired legacy components and orange cursor are cleanly removed', () => {
  const removed = [
    'src/components/showcase/CustomCursor.tsx',
    'src/components/showcase/FactoryApertureLoader.tsx',
    'src/components/showcase/CustomizeModal.tsx',
    'src/components/showcase/HeroSection.tsx',
    'src/components/showcase/HomeProductsSection.tsx',
    'src/components/showcase/RigidityMacroSection.tsx',
    'src/components/showcase/ShopTheLookSection.tsx',
    'src/components/showcase/FloatingFooterSection.tsx',
    'src/components/showcase/CategorySpatialStage.tsx',
    'src/components/showcase/chair3d',
  ];
  for (const rel of removed) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), false, `expected removed: ${rel}`);
  }
});

test('zero #FF7700 orange controls or em dashes appear across D2C storefront components', () => {
  const files = [
    'src/components/showcase/ShowcaseNavbar.tsx',
    'src/components/showcase/SearchOverlay.tsx',
    'src/components/showcase/AccountSheet.tsx',
    'src/components/showcase/QuoteBagDrawer.tsx',
    'src/components/showcase/D2cFooter.tsx',
    'src/components/showcase/RoomWalkIntro.tsx',
    'src/components/showcase/ShowcaseProductCard.tsx',
    'src/components/showcase/RoomWipeHero.tsx',
    'src/components/showcase/CategoryAccordionSection.tsx',
    'src/components/showcase/OutdoorRigiditySection.tsx',
    'src/components/showcase/BestsellersSection.tsx',
    'src/components/showcase/CustomizationFlexSection.tsx',
    'src/components/showcase/ProcessJourneySection.tsx',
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
    assert.ok(!src.toLowerCase().includes('#ff7700'), `orange hex found in ${rel}`);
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

test('pricing shimmer is strictly scoped to cards, search hits, PDP, sticky bar, and cart', () => {
  const allowedPriceFiles = [
    'src/components/showcase/ShowcaseProductCard.tsx',
    'src/components/showcase/SearchOverlay.tsx',
    'src/components/showcase/ProductDetailClient.tsx',
    'src/components/showcase/QuoteBagDrawer.tsx',
  ];
  for (const rel of allowedPriceFiles) {
    assert.match(read(rel), /CountUpPrice/, `expected CountUpPrice in ${rel}`);
  }

  const forbiddenPriceFiles = [
    'src/components/showcase/RoomWalkIntro.tsx',
    'src/components/showcase/RoomWipeHero.tsx',
    'src/components/showcase/CategoryAccordionSection.tsx',
    'src/components/showcase/OutdoorRigiditySection.tsx',
    'src/components/showcase/CustomizationFlexSection.tsx',
    'src/components/showcase/ProcessJourneySection.tsx',
    'src/components/showcase/ShowcaseNavbar.tsx',
  ];
  for (const rel of forbiddenPriceFiles) {
    const src = read(rel);
    assert.ok(!src.includes('CountUpPrice'), `unexpected CountUpPrice in ${rel}`);
    assert.ok(!src.includes('df-price-shimmer'), `unexpected price shimmer in ${rel}`);
  }
});

test('auto-running motion components include keyboard-accessible Pause or Skip controls', () => {
  assert.match(read('src/components/showcase/RoomWalkIntro.tsx'), /Skip intro/);
  assert.match(read('src/components/showcase/RoomWalkIntro.tsx'), /Pause intro/);
  assert.match(read('src/components/showcase/CategoryAccordionSection.tsx'), /Pause category rotation/);
  assert.match(read('src/components/showcase/OutdoorRigiditySection.tsx'), /Pause workshop film/);
  assert.match(read('src/components/showcase/AboutClient.tsx'), /Pause workshop film/);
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

  const rig = read('src/components/showcase/OutdoorRigiditySection.tsx');
  assert.match(rig, /role="tabpanel"/);
  assert.match(rig, /aria-controls=/);
  assert.match(rig, /prefers-reduced-motion/);

  const about = read('src/components/showcase/AboutClient.tsx');
  assert.match(about, /prefers-reduced-motion/);

  const ctx = read('src/components/showcase/ShowcaseContext.tsx');
  assert.match(ctx, /usePathname/);
});
