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
