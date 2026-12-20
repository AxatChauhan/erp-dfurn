const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');

if (typeof Module.registerHooks === 'function') {
  Module.registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        if (specifier.startsWith('.') && context.parentURL && !specifier.endsWith('.ts')) {
          const parentPath = fileURLToPath(context.parentURL);
          const candidate = path.resolve(path.dirname(parentPath), `${specifier}.ts`);
          if (fs.existsSync(candidate)) {
            return { url: pathToFileURL(candidate).href, shortCircuit: true };
          }
        }
        throw err;
      }
    },
  });
}

const ROOT = path.resolve(__dirname, '..');

test('D2C taxonomy exposes exact 5 primary categories, mega-menu ranges, and legacy redirects', () => {
  const {
    D2C_PRIMARY_CATEGORIES,
    LEGACY_CATEGORY_REDIRECTS,
    MEGA_MENU_RANGES,
    rangeSlugToLabel,
  } = require(path.join(ROOT, 'src/components/showcase/showcaseCategories.ts'));

  assert.deepEqual(
    D2C_PRIMARY_CATEGORIES.map((c) => c.slug),
    ['living', 'bedroom', 'outdoor', 'work-from-home', 'foyers']
  );

  assert.ok(MEGA_MENU_RANGES.length >= 10);
  assert.equal(rangeSlugToLabel('outdoor-loungers'), 'Outdoor Loungers');

  assert.deepEqual(LEGACY_CATEGORY_REDIRECTS.sofas, { slug: 'living', range: 'sofas' });
  assert.deepEqual(LEGACY_CATEGORY_REDIRECTS['outdoor-sofas'], { slug: 'outdoor', range: 'outdoor-sofas' });
  assert.deepEqual(LEGACY_CATEGORY_REDIRECTS['outdoor-chairs'], { slug: 'outdoor', range: 'outdoor-chairs' });
  assert.deepEqual(LEGACY_CATEGORY_REDIRECTS['outdoor-tables'], { slug: 'outdoor', range: 'outdoor-tables' });
  assert.deepEqual(LEGACY_CATEGORY_REDIRECTS.loungers, { slug: 'outdoor', range: 'outdoor-loungers' });
  assert.deepEqual(LEGACY_CATEGORY_REDIRECTS.swings, { slug: 'outdoor', range: 'swings' });
});

test('D2C_PRODUCTS enriches all 91 inventory SKUs + 16 preview SKUs with prices, L×B×H mm, lifestyle, and zero em dashes', () => {
  const { D2C_PRODUCTS } = require(path.join(ROOT, 'src/components/showcase/d2cCatalogEnrichment.ts'));
  const {
    D2C_PRIMARY_CATEGORIES,
    getProductsByCategoryAndRange,
  } = require(path.join(ROOT, 'src/components/showcase/showcaseCategories.ts'));

  assert.ok(D2C_PRODUCTS.length >= 111, `expected >= 111 SKUs (4 signature + 91 inventory + 16 preview), got ${D2C_PRODUCTS.length}`);

  const dimRe = /^L \d+ × B \d+ × H \d+ mm$/;
  const ids = new Set();

  for (const p of D2C_PRODUCTS) {
    assert.ok(!ids.has(p.id), `duplicate product id: ${p.id}`);
    ids.add(p.id);
    assert.ok(p.numericPrice > 0, `expected positive price for ${p.id}`);
    assert.ok(p.priceLabel.includes('₹'), `expected ₹ priceLabel for ${p.id}, got ${p.priceLabel}`);
    assert.ok(dimRe.test(p.dimensions), `expected L × B × H mm for ${p.id}, got ${p.dimensions}`);
    assert.ok(p.swatches.length >= 1, `expected swatches for ${p.id}`);
    assert.ok(p.lifestyleImage && p.lifestyleImage.startsWith('/showcase/d2c/'), `bad lifestyleImage for ${p.id}`);
    assert.ok(p.swatchMacroImage && p.swatchMacroImage.length > 0, `missing swatchMacroImage for ${p.id}`);
    assert.ok(p.fabricGallery.length >= 1, `missing fabricGallery for ${p.id}`);
    assert.ok(p.primaryCategories.length >= 1, `missing primaryCategories for ${p.id}`);

    const textFields = [
      p.name,
      p.tagline,
      p.materials,
      p.dimensions,
      ...p.highlights,
      ...p.specs.flatMap((s) => [s.label, s.value]),
    ];
    for (const t of textFields) {
      assert.ok(!t.includes('—'), `em dash found in ${p.id}: ${t}`);
    }
  }

  for (const cat of D2C_PRIMARY_CATEGORIES) {
    const allInCat = getProductsByCategoryAndRange(D2C_PRODUCTS, cat.slug);
    assert.ok(allInCat.length >= 4, `category ${cat.slug} has too few products: ${allInCat.length}`);
    for (const r of cat.ranges) {
      const inRange = getProductsByCategoryAndRange(D2C_PRODUCTS, cat.slug, r.slug);
      assert.ok(inRange.length >= 1, `range ${cat.slug}/${r.slug} has 0 products`);
    }
  }

  // Swings appear in both living and outdoor
  const livingSwings = getProductsByCategoryAndRange(D2C_PRODUCTS, 'living', 'swings');
  const outdoorSwings = getProductsByCategoryAndRange(D2C_PRODUCTS, 'outdoor', 'swings');
  assert.ok(livingSwings.length >= 1, 'living swings must be cross-listed');
  assert.ok(outdoorSwings.length >= 1, 'outdoor swings must be listed');

  // Featured bestsellers are the 3 flagship multi-color pieces across Living + Outdoor
  const { getBestsellerProducts } = require(path.join(ROOT, 'src/components/showcase/d2cCatalogEnrichment.ts'));
  const best = getBestsellerProducts(3);
  assert.equal(best.length, 3);
  assert.deepEqual(
    best.map((p) => p.id),
    ['olive-sofa', 'terracotta-daybed', 'woven-chair']
  );
  for (const p of best) {
    const distinctImgs = new Set(p.swatches.map((s) => s.image));
    assert.ok(distinctImgs.size >= 3, `expected >= 3 distinct color images for bestseller ${p.id}`);
  }
});
