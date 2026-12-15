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
  for (const prodPng of ['prod-olive-sofa.png', 'prod-terracotta-daybed.png', 'prod-woven-chair.png', 'prod-round-table.png']) {
    const bytes = fs.statSync(path.join(ROOT, 'public/showcase', prodPng)).size;
    assert.equal(bytes >= 150 * 1024, true, `${prodPng} is too small/blurry (${bytes} bytes)`);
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

test('HeroSection uses next/image preload, ShowcaseNavbar, auto-rotate, icon controls, and 3-thumb switcher', () => {
  const heroPath = path.join(ROOT, 'src/components/showcase/HeroSection.tsx');
  assert.equal(fs.existsSync(heroPath), true, 'Missing HeroSection.tsx');
  const content = fs.readFileSync(heroPath, 'utf8');
  assert.match(content, /from ['"]next\/image['"]/);
  assert.match(content, /\bpreload/);
  assert.doesNotMatch(content, /\bpriority\b/);
  assert.match(content, /ShowcaseNavbar/);
  assert.match(content, /Book a Free Design/);
  assert.match(content, /HERO_ENVIRONMENTS/);
  assert.match(content, /HERO_AUTO_ROTATE_MS/);
  assert.match(content, /Previous hero look/);
  assert.match(content, /Next hero look/);
  assert.match(content, /Pause hero rotation/);
  assert.match(content, /Play hero rotation/);
});

test('HomeProductsSection uses ShowcaseProductCard, swatches, Customize trigger, and links to /showcase/products', () => {
  const prodPath = path.join(ROOT, 'src/components/showcase/HomeProductsSection.tsx');
  assert.equal(fs.existsSync(prodPath), true, 'Missing HomeProductsSection.tsx');
  const content = fs.readFileSync(prodPath, 'utf8');
  assert.match(content, /onSelectSwatch/);
  assert.match(content, /onOpenCustomize/);
  assert.match(content, /onAddToBag/);
  assert.match(content, /ShowcaseProductCard/);
  assert.match(content, /href="\/showcase\/products"/);
});

test('RigidityMacroSection uses unified StageCraftOverlay hairline callouts and outdoor rigidity points', () => {
  const rigPath = path.join(ROOT, 'src/components/showcase/RigidityMacroSection.tsx');
  assert.equal(fs.existsSync(rigPath), true, 'Missing RigidityMacroSection.tsx');
  const content = fs.readFileSync(rigPath, 'utf8');
  assert.match(content, /\/showcase\/rigidity-macro\.jpg/);
  assert.match(content, /StageCraftOverlay/);
  assert.match(content, /outdoor rigidity\./);
});

test('ShopTheLookSection supports Outdoor and Living looks, all-links toggle, and StageCraftOverlay callouts', () => {
  const lookPath = path.join(ROOT, 'src/components/showcase/ShopTheLookSection.tsx');
  assert.equal(fs.existsSync(lookPath), true, 'Missing ShopTheLookSection.tsx');
  const content = fs.readFileSync(lookPath, 'utf8');
  assert.match(content, /outdoor/);
  assert.match(content, /living/);
  assert.match(content, /Show All Product Links/);
  assert.match(content, /onSelectProduct/);
  assert.match(content, /StageCraftOverlay/);
});

test('FloatingFooterSection implements scroll-triggered reveal with reduced-motion fallback', () => {
  const footerPath = path.join(ROOT, 'src/components/showcase/FloatingFooterSection.tsx');
  assert.equal(fs.existsSync(footerPath), true, 'Missing FloatingFooterSection.tsx');
  const content = fs.readFileSync(footerPath, 'utf8');
  assert.match(content, /IntersectionObserver/);
  assert.match(content, /prefers-reduced-motion/);
  assert.match(content, /motion-reduce:/);
  assert.match(content, /replayTransition|Replay/);
  assert.match(content, /\/showcase\/shop-look-living\.jpg/);
  assert.match(content, /\/logo\.png/);
  assert.match(content, /if\s*\(\s*!agreed\s*\)/);
  assert.match(content, /href="\/privacy"/);
});

test('ShowcaseClient consumes useShowcase context and renders all showcase sections', () => {
  const clientPath = path.join(ROOT, 'src/components/showcase/ShowcaseClient.tsx');
  assert.equal(fs.existsSync(clientPath), true);
  const content = fs.readFileSync(clientPath, 'utf8');
  assert.match(content, /useShowcase/);
  assert.match(content, /HeroSection/);
  assert.match(content, /HomeProductsSection/);
  assert.match(content, /RigidityMacroSection/);
  assert.match(content, /ShopTheLookSection/);
  assert.match(content, /FloatingFooterSection/);
});

test('ShopTheLookSection delegates quadrant clamping to StageCraftOverlay to prevent edge clipping', () => {
  const lookCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShopTheLookSection.tsx'), 'utf8');
  assert.match(lookCode, /StageCraftOverlay/);
  const scoCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/StageCraftOverlay.tsx'), 'utf8');
  assert.match(scoCode, /px > 0\.52/);
  assert.match(scoCode, /py < 0\.36/);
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

  const ctxCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseContext.tsx'), 'utf8');
  assert.match(ctxCode, /CustomCursor/);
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

test('ShowcaseContext provides shared swatches, bag, language, search, Escape drawer, and CustomCursor without localStorage', () => {
  const ctxPath = path.join(ROOT, 'src/components/showcase/ShowcaseContext.tsx');
  assert.equal(fs.existsSync(ctxPath), true, 'Missing ShowcaseContext.tsx');
  const code = fs.readFileSync(ctxPath, 'utf8');
  assert.match(code, /export function ShowcaseProvider/);
  assert.match(code, /export function useShowcase/);
  assert.match(code, /Escape/);
  assert.match(code, /removeFromBag/);
  assert.match(code, /CustomCursor/);
  assert.doesNotMatch(code, /localStorage/);
});

test('ShowcaseNavbar renders floating pill nav, /showcase/products link, /logo.png, and mobile menu/search', () => {
  const navPath = path.join(ROOT, 'src/components/showcase/ShowcaseNavbar.tsx');
  assert.equal(fs.existsSync(navPath), true, 'Missing ShowcaseNavbar.tsx');
  const code = fs.readFileSync(navPath, 'utf8');
  assert.match(code, /\/logo\.png/);
  assert.match(code, /['"]\/showcase\/products['"]/);
  assert.match(code, /mobileMenuOpen/);
  assert.match(code, /aria-label="Open navigation menu"|aria-label="Toggle navigation menu"/);
});

test('ShowcaseProductCard implements Split-Plane Floor Shadow Parallax, live activeSwatch.image swap, PDP link, and omits listing info popup', () => {
  const cardPath = path.join(ROOT, 'src/components/showcase/ShowcaseProductCard.tsx');
  assert.equal(fs.existsSync(cardPath), true, 'Missing ShowcaseProductCard.tsx');
  const code = fs.readFileSync(cardPath, 'utf8');
  assert.match(code, /activeSwatch\.image/);
  assert.match(code, /df-fshad/);
  assert.match(code, /df-ph/);
  assert.match(code, /--px/);
  assert.match(code, /--py/);
  assert.doesNotMatch(code, /info-popup-/);
  assert.match(code, /\/showcase\/products\/\$\{product\.id\}/);
});

test('RigidityMacroSection uses mobile focal point object-[68%_center] and synced StageCraftOverlay offset', () => {
  const rigCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/RigidityMacroSection.tsx'), 'utf8');
  assert.match(rigCode, /object-\[68%_center\]/);
  assert.match(rigCode, /\[--ox:0\.68\]/);
  assert.match(rigCode, /bg-gradient-to/);
});

test('FloatingFooterSection renders bilingual EN_HI_COPY dictionary', () => {
  const footerCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/FloatingFooterSection.tsx'), 'utf8');
  assert.match(footerCode, /EN_HI_COPY/);
  assert.match(footerCode, /copy\./);
});

test('showcase layout wraps /showcase/* routes in ShowcaseProvider', () => {
  const layoutPath = path.join(ROOT, 'src/app/showcase/layout.tsx');
  assert.equal(fs.existsSync(layoutPath), true, 'Missing src/app/showcase/layout.tsx');
  const code = fs.readFileSync(layoutPath, 'utf8');
  assert.match(code, /ShowcaseProvider/);
});

test('ProductsCatalogClient and /showcase/products support category filter, sort, search, and ShowcaseProductCard', () => {
  const pagePath = path.join(ROOT, 'src/app/showcase/products/page.tsx');
  const clientPath = path.join(ROOT, 'src/components/showcase/ProductsCatalogClient.tsx');
  assert.equal(fs.existsSync(pagePath), true, 'Missing src/app/showcase/products/page.tsx');
  assert.equal(fs.existsSync(clientPath), true, 'Missing ProductsCatalogClient.tsx');
  const code = fs.readFileSync(clientPath, 'utf8');
  assert.match(code, /ShowcaseNavbar/);
  assert.match(code, /ShowcaseProductCard/);
  assert.match(code, /Living/);
  assert.match(code, /Outdoor/);
  assert.match(code, /FloatingFooterSection/);
});

test('ProductDetailClient and /showcase/products/[id] use async Next.js 16 params, technical spec table, and swatch switcher', () => {
  const pdpPagePath = path.join(ROOT, 'src/app/showcase/products/[id]/page.tsx');
  const pdpClientPath = path.join(ROOT, 'src/components/showcase/ProductDetailClient.tsx');
  assert.equal(fs.existsSync(pdpPagePath), true, 'Missing src/app/showcase/products/[id]/page.tsx');
  assert.equal(fs.existsSync(pdpClientPath), true, 'Missing ProductDetailClient.tsx');
  const pageCode = fs.readFileSync(pdpPagePath, 'utf8');
  assert.match(pageCode, /await\s+params/);
  assert.match(pageCode, /notFound/);
  assert.match(pageCode, /generateStaticParams/);
  const clientCode = fs.readFileSync(pdpClientPath, 'utf8');
  assert.match(clientCode, /Technical Specifications/);
  assert.match(clientCode, /activeSwatch\.image/);
  assert.match(clientCode, /StageCraftOverlay/);
  assert.match(clientCode, /df-fshad/);
  assert.match(clientCode, /Add to Quote Bag/);
});

test('ported StageCraftOverlay, Split-Plane Parallax CSS, and all 91 D-furn product photos/sketches exist cleanly', () => {
  const scoPath = path.join(ROOT, 'src/components/showcase/StageCraftOverlay.tsx');
  const scoCssPath = path.join(ROOT, 'src/components/showcase/StageCraftOverlay.css');
  const effectsCssPath = path.join(ROOT, 'src/components/showcase/showcaseEffects.css');
  const catalogGenPath = path.join(ROOT, 'src/components/showcase/catalogInventory.generated.ts');

  assert.equal(fs.existsSync(scoPath), true, 'Missing StageCraftOverlay.tsx');
  assert.equal(fs.existsSync(scoCssPath), true, 'Missing StageCraftOverlay.css');
  assert.equal(fs.existsSync(effectsCssPath), true, 'Missing showcaseEffects.css');
  assert.equal(fs.existsSync(catalogGenPath), true, 'Missing catalogInventory.generated.ts');

  const scoCode = fs.readFileSync(scoPath, 'utf8');
  assert.match(scoCode, /Inspect craft/);
  assert.match(scoCode, /Drafting wipe/);
  assert.match(scoCode, /projectAnchor/);

  const effectsCss = fs.readFileSync(effectsCssPath, 'utf8');
  assert.match(effectsCss, /--glass-backdrop/);
  assert.match(effectsCss, /\.df-fshad/);
  assert.match(effectsCss, /translate:\s*calc\(var\(--px,\s*0\)\s*\*\s*-11px\)/);

  const heroCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/HeroSection.tsx'), 'utf8');
  assert.match(heroCode, /StageCraftOverlay/);

  const sketches = fs.readdirSync(path.join(ROOT, 'public/photos/sketches')).filter((f) => f.endsWith('.webp'));
  const productDirs = fs.readdirSync(path.join(ROOT, 'public/photos/products'));
  assert.equal(sketches.length >= 91, true, `Expected >= 91 sketches, got ${sketches.length}`);
  assert.equal(productDirs.length >= 91, true, `Expected >= 91 product photo dirs, got ${productDirs.length}`);

  const dataCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/showcaseData.ts'), 'utf8');
  assert.match(dataCode, /CATALOG_INVENTORY_PRODUCTS/);
  assert.match(dataCode, /export\s+function\s+filterShowcaseProducts/);
  assert.match(dataCode, /export\s+const\s+STONE_BACKDROP_STYLE/);

  const pdpCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ProductDetailClient.tsx'), 'utf8');
  assert.match(pdpCode, /overflow-x-clip/);
  assert.doesNotMatch(pdpCode, /overflow-x-hidden/);

  const ctxCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseContext.tsx'), 'utf8');
  assert.match(ctxCode, /data-showcase-footer/);
  assert.match(ctxCode, /getClientRects/);

  const navCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseNavbar.tsx'), 'utf8');
  assert.match(navCode, /Escape/);
  assert.match(navCode, /aria-controls="mobile-nav-drawer"/);
});

test('factory montage video assets and 3-beat metadata exist within size budget', () => {
  const mp4Path = path.join(ROOT, 'public/showcase/factory-montage.mp4');
  const posterPath = path.join(ROOT, 'public/showcase/factory-poster.jpg');
  assert.equal(fs.existsSync(mp4Path), true, 'Missing public/showcase/factory-montage.mp4');
  assert.equal(fs.existsSync(posterPath), true, 'Missing public/showcase/factory-poster.jpg');

  const mp4Bytes = fs.statSync(mp4Path).size;
  assert.equal(mp4Bytes > 0 && mp4Bytes <= 500 * 1024, true, `factory-montage.mp4 size ${mp4Bytes} out of budget (<= 512000 bytes)`);

  const dataCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/showcaseData.ts'), 'utf8');
  assert.match(dataCode, /export\s+const\s+FACTORY_VIDEO_SRC\s*=\s*['"]\/showcase\/factory-montage\.mp4['"]/);
  assert.match(dataCode, /export\s+const\s+FACTORY_POSTER_SRC\s*=\s*['"]\/showcase\/factory-poster\.jpg['"]/);
  assert.match(dataCode, /export\s+const\s+FACTORY_VIDEO_BEATS/);
  assert.match(dataCode, /01\s+RAW\s+STEEL/i);
  assert.match(dataCode, /02\s+PRECISION\s+JOINERY/i);
  assert.match(dataCode, /03\s+LIVING\s+FINISH/i);
});

test('showcase layout pre-paint gate, globals.css skip rule, and ShowcaseContext intro controls exist', () => {
  const layoutCode = fs.readFileSync(path.join(ROOT, 'src/app/showcase/layout.tsx'), 'utf8');
  assert.match(layoutCode, /dfurnIntro/);
  assert.match(layoutCode, /sessionStorage/);
  assert.match(layoutCode, /prefers-reduced-motion/);

  const cssCode = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
  assert.match(cssCode, /\[data-dfurn-intro=['"]skip['"]\]\s+\[data-factory-loader\]/);

  const ctxCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseContext.tsx'), 'utf8');
  assert.match(ctxCode, /export\s+const\s+INTRO_STORAGE_KEY\s*=\s*['"]dfurn_showcase_intro_seen['"]/);
  assert.match(ctxCode, /introState/);
  assert.match(ctxCode, /startIntroReveal/);
  assert.match(ctxCode, /completeIntro/);
  assert.match(ctxCode, /skipIntro/);
  assert.match(ctxCode, /replayIntro/);
});

test('FactoryApertureLoader implements full-screen video curtain, FLIP logo transition, Skip Intro, and reduced-motion', () => {
  const loaderPath = path.join(ROOT, 'src/components/showcase/FactoryApertureLoader.tsx');
  assert.equal(fs.existsSync(loaderPath), true, 'Missing FactoryApertureLoader.tsx');
  const code = fs.readFileSync(loaderPath, 'utf8');
  assert.match(code, /data-factory-loader/);
  assert.match(code, /data-testid="factory-aperture-loader"/);
  assert.match(code, /FACTORY_VIDEO_SRC/);
  assert.match(code, /FACTORY_POSTER_SRC/);
  assert.match(code, /autoPlay/);
  assert.match(code, /muted/);
  assert.match(code, /playsInline/);
  assert.doesNotMatch(code, /aspect-video/);
  assert.doesNotMatch(code, /bg-white\/95/);
  assert.match(code, /inset\(0 0 100% 0\)/);
  assert.match(code, /showcase-navbar-logo/);
  assert.match(code, /getBoundingClientRect/);
  assert.match(code, /translate3d/);
  assert.match(code, /padStart\(3,\s*['"]0['"]\)/);
  assert.match(code, /Skip Intro/);
  assert.match(code, /Escape/);
  assert.match(code, /prefers-reduced-motion/);
  assert.match(code, /getAnimations/);
  assert.match(code, /pointer-events-none/);
  assert.doesNotMatch(code, /\u2014/);

  const clientCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseClient.tsx'), 'utf8');
  assert.match(clientCode, /FactoryApertureLoader/);
});

test('RigidityMacroSection omits floating video overlay and FloatingFooterSection adds Replay Intro', () => {
  const rigCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/RigidityMacroSection.tsx'), 'utf8');
  assert.doesNotMatch(rigCode, /<video/);

  const dataCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/showcaseData.ts'), 'utf8');
  assert.match(dataCode, /replayIntro:\s*['"]Replay Factory Intro['"]/);
  assert.match(dataCode, /replayIntro:\s*['"]फ़ैक्टरी इंट्रो फिर देखें['"]/);

  const footerCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/FloatingFooterSection.tsx'), 'utf8');
  assert.match(footerCode, /replayIntro/);
  assert.match(footerCode, /copy\.replayIntro/);

  const shopLookCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShopTheLookSection.tsx'), 'utf8');
  assert.match(shopLookCode, /aspect-video/);
});

test('ShowcaseNavbar exposes showcase-navbar-logo target and coordinates handoff opacity with introState', () => {
  const navCode = fs.readFileSync(path.join(ROOT, 'src/components/showcase/ShowcaseNavbar.tsx'), 'utf8');
  assert.match(navCode, /data-testid="showcase-navbar-logo"/);
  assert.match(navCode, /introState/);
  assert.match(navCode, /opacity-0/);
  assert.match(navCode, /opacity-100/);
});
