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

test('showcaseData exports typed catalog with existing assets and 4 prioritized products', () => {
  const dataPath = path.join(ROOT, 'src/components/showcase/showcaseData.ts');
  assert.equal(fs.existsSync(dataPath), true, 'Missing showcaseData.ts');
  const content = fs.readFileSync(dataPath, 'utf8');
  assert.match(content, /export\s+const\s+SHOWCASE_PRODUCTS/);
  assert.match(content, /export\s+const\s+RIGIDITY_POINTS/);
  assert.match(content, /export\s+const\s+SHOP_LOOK_SCENES/);
  assert.match(content, /export\s+const\s+HERO_ENVIRONMENTS/);

  const referenced = [...content.matchAll(/\/showcase\/([a-z0-9.-]+\.(?:jpg|png))/gi)].map(m => m[1]);
  assert.ok(referenced.length >= 8, 'Expected at least 8 showcase asset references');
  for (const file of referenced) {
    assert.equal(fs.existsSync(path.join(ROOT, 'public/showcase', file)), true, `Broken asset ref: ${file}`);
  }

  for (const id of ['olive-sofa', 'terracotta-daybed', 'woven-chair', 'round-table']) {
    assert.match(content, new RegExp(`id:\\s*['"]${id}['"]`), `Missing product ${id}`);
  }
  assert.match(content, /outdoor\s*:/);
  assert.match(content, /living\s*:/);
});

test('CustomizeModal supports Escape close, swatch selection, and Add to Bag', () => {
  const modalPath = path.join(ROOT, 'src/components/showcase/CustomizeModal.tsx');
  assert.equal(fs.existsSync(modalPath), true, 'Missing CustomizeModal.tsx');
  const content = fs.readFileSync(modalPath, 'utf8');
  assert.match(content, /Escape/);
  assert.match(content, /onSelectSwatch/);
  assert.match(content, /onAddToBag/);
  assert.match(content, /role="dialog"/);
});

test('HeroSection uses next/image preload, floating pill nav, CTA, and 3-thumb switcher', () => {
  const heroPath = path.join(ROOT, 'src/components/showcase/HeroSection.tsx');
  assert.equal(fs.existsSync(heroPath), true, 'Missing HeroSection.tsx');
  const content = fs.readFileSync(heroPath, 'utf8');
  assert.match(content, /from ['"]next\/image['"]/);
  assert.match(content, /\bpreload\b/);
  assert.doesNotMatch(content, /\bpriority\b/);
  assert.match(content, /\/logo\.png/);
  assert.match(content, /Book a Free Design/);
  assert.match(content, /HERO_ENVIRONMENTS/);
});

test('HomeProductsSection renders swatches, Customize trigger, and Bag button', () => {
  const prodPath = path.join(ROOT, 'src/components/showcase/HomeProductsSection.tsx');
  assert.equal(fs.existsSync(prodPath), true, 'Missing HomeProductsSection.tsx');
  const content = fs.readFileSync(prodPath, 'utf8');
  assert.match(content, /onSelectSwatch/);
  assert.match(content, /onOpenCustomize/);
  assert.match(content, /onAddToBag/);
  assert.match(content, /Customize/);
});

test('RigidityMacroSection renders interactive hotspot buttons and detail card', () => {
  const rigPath = path.join(ROOT, 'src/components/showcase/RigidityMacroSection.tsx');
  assert.equal(fs.existsSync(rigPath), true, 'Missing RigidityMacroSection.tsx');
  const content = fs.readFileSync(rigPath, 'utf8');
  assert.match(content, /\/showcase\/rigidity-macro\.jpg/);
  assert.match(content, /aria-pressed/);
  assert.match(content, /outdoor rigidity\./);
});

test('ShopTheLookSection supports Outdoor and Living looks, all-links toggle, and mobile-safe popovers', () => {
  const lookPath = path.join(ROOT, 'src/components/showcase/ShopTheLookSection.tsx');
  assert.equal(fs.existsSync(lookPath), true, 'Missing ShopTheLookSection.tsx');
  const content = fs.readFileSync(lookPath, 'utf8');
  assert.match(content, /outdoor/);
  assert.match(content, /living/);
  assert.match(content, /Show All Product Links/);
  assert.match(content, /onSelectProduct/);
  assert.match(content, /clamp\(/);
});

test('FloatingFooterSection implements scroll-triggered reveal with reduced-motion fallback', () => {
  const footerPath = path.join(ROOT, 'src/components/showcase/FloatingFooterSection.tsx');
  assert.equal(fs.existsSync(footerPath), true, 'Missing FloatingFooterSection.tsx');
  const content = fs.readFileSync(footerPath, 'utf8');
  assert.match(content, /IntersectionObserver/);
  assert.match(content, /prefers-reduced-motion/);
  assert.match(content, /motion-reduce:/);
  assert.match(content, /Replay/);
  assert.match(content, /\/showcase\/shop-look-living\.jpg/);
  assert.match(content, /\/logo\.png/);
  assert.match(content, /if\s*\(\s*!agreed\s*\)/);
  assert.match(content, /href="\/privacy"/);
});

test('ShowcaseClient Quote Bag supports Escape close and item removal', () => {
  const clientPath = path.join(ROOT, 'src/components/showcase/ShowcaseClient.tsx');
  assert.equal(fs.existsSync(clientPath), true);
  const content = fs.readFileSync(clientPath, 'utf8');
  assert.match(content, /Escape/);
  assert.match(content, /handleRemoveFromBag|Remove/);
});

test('ShopTheLookSection uses responsive --card-clamp so sm cards do not clip', () => {
  const lookPath = path.join(ROOT, 'src/components/showcase/ShopTheLookSection.tsx');
  const content = fs.readFileSync(lookPath, 'utf8');
  assert.match(content, /--card-clamp/);
});

test('RigidityMacroSection places mobile detail card below image without overlapping hotspots', () => {
  const rigPath = path.join(ROOT, 'src/components/showcase/RigidityMacroSection.tsx');
  const content = fs.readFileSync(rigPath, 'utf8');
  assert.doesNotMatch(content, /mt-56/);
});

test('CustomCursor renders stemless #FF7700 orange arrow and tip click circle', () => {
  const cursorPath = path.join(ROOT, 'src/components/showcase/CustomCursor.tsx');
  assert.equal(fs.existsSync(cursorPath), true, 'Missing CustomCursor.tsx');
  const cursorCode = fs.readFileSync(cursorPath, 'utf8');
  assert.match(cursorCode, /pointer: fine/);
  assert.match(cursorCode, /prefers-reduced-motion/);
  assert.match(cursorCode, /#FF7700/);
  assert.match(cursorCode, /<svg/);
  assert.match(cursorCode, /pointerdown/);
  assert.match(cursorCode, /click-ripple|rippleRef/);

  const clientCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseClient.tsx'), 'utf8');
  assert.match(clientCode, /CustomCursor/);
});

test('every product swatch defines an existing variant image and specs metadata', () => {
  const dataPath = path.join(ROOT, 'src/components/showcase/showcaseData.ts');
  const content = fs.readFileSync(dataPath, 'utf8');
  assert.match(content, /specs:/);
  assert.match(content, /leadTime:/);
  assert.match(content, /warranty:/);
  assert.match(content, /EN_HI_COPY/);

  const variantRefs = [...content.matchAll(/\/showcase\/variants\/([a-z0-9.-]+\.png)/gi)].map(m => m[1]);
  assert.equal(variantRefs.length >= 9, true, 'Expected at least 9 variant image paths');
  for (const file of variantRefs) {
    assert.equal(fs.existsSync(path.join(ROOT, 'public/showcase/variants', file)), true, `Missing variant ${file}`);
  }
});
