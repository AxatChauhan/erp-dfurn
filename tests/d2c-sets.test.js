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

test('D2C_SHOWCASE_SETS exposes exactly 2 premade sets per category across all 5 categories', () => {
  const { D2C_PRIMARY_CATEGORIES } = require(path.join(
    ROOT,
    'src/components/showcase/showcaseCategories.ts'
  ));
  const {
    D2C_SHOWCASE_SETS,
    getShowcaseSetGroups,
    getShowcaseSetsByCategory,
    getShowcaseSetBySlug,
  } = require(path.join(ROOT, 'src/components/showcase/showcaseSets.ts'));

  assert.equal(D2C_PRIMARY_CATEGORIES.length, 5);
  assert.equal(D2C_SHOWCASE_SETS.length, 10);

  const groups = getShowcaseSetGroups();
  assert.equal(groups.length, 5);

  const seenSlugs = new Set();
  for (const cat of D2C_PRIMARY_CATEGORIES) {
    const setsInCat = getShowcaseSetsByCategory(cat.slug);
    assert.equal(setsInCat.length, 2, `expected 2 sets for category ${cat.slug}, got ${setsInCat.length}`);
    for (const set of setsInCat) {
      assert.ok(!seenSlugs.has(set.slug), `duplicate set slug: ${set.slug}`);
      seenSlugs.add(set.slug);
      assert.equal(getShowcaseSetBySlug(set.slug)?.id, set.id);
    }
  }
});

test('Every showcase set computes 5% discount, valid hotspots, and zero em dashes', () => {
  const { D2C_SHOWCASE_SETS } = require(path.join(
    ROOT,
    'src/components/showcase/showcaseSets.ts'
  ));

  for (const set of D2C_SHOWCASE_SETS) {
    assert.ok(set.resolvedPieces.length >= 2, `set ${set.slug} must have >= 2 pieces`);
    assert.equal(set.pricing.discountPct, 5);

    const expectedIndividual = set.resolvedPieces.reduce(
      (sum, p) => sum + p.product.numericPrice * p.quantity,
      0
    );
    const expectedSetPrice = Math.round(expectedIndividual * 0.95);
    assert.equal(set.pricing.individualTotal, expectedIndividual);
    assert.equal(set.pricing.setPrice, expectedSetPrice);
    assert.equal(set.pricing.discountAmount, expectedIndividual - expectedSetPrice);

    for (const piece of set.resolvedPieces) {
      assert.ok(piece.hotspot.x >= 0 && piece.hotspot.x <= 1, `bad x hotspot in ${set.slug}`);
      assert.ok(piece.hotspot.y >= 0 && piece.hotspot.y <= 1, `bad y hotspot in ${set.slug}`);
      assert.ok(!piece.roleLabel.includes('—'), `em dash in roleLabel: ${piece.roleLabel}`);
    }

    const heroFile = path.join(ROOT, 'public', set.heroImage.replace(/^\//, ''));
    const layerFile = path.join(ROOT, 'public', set.productsLayerImage.replace(/^\//, ''));
    assert.ok(fs.existsSync(heroFile), `missing heroImage on disk: ${set.heroImage}`);
    assert.ok(fs.existsSync(layerFile), `missing productsLayerImage on disk: ${set.productsLayerImage}`);
    assert.ok(fs.statSync(heroFile).size > 10000, `heroImage unexpectedly small: ${set.heroImage}`);
    assert.ok(fs.statSync(layerFile).size > 10000, `productsLayerImage unexpectedly small: ${set.productsLayerImage}`);

    const texts = [
      set.name,
      set.eyebrow,
      set.tagline,
      set.roomFootprint,
      ...set.highlights,
    ];
    for (const t of texts) {
      assert.ok(!t.includes('—'), `em dash found in ${set.slug}: ${t}`);
    }
  }
});

test('computeQuoteBreakdown tracks curated set savings and mixed product + set totals', () => {
  const { computeQuoteBreakdown } = require(path.join(
    ROOT,
    'src/components/showcase/quotePricing.ts'
  ));
  const { D2C_SHOWCASE_SETS } = require(path.join(
    ROOT,
    'src/components/showcase/showcaseSets.ts'
  ));

  const set = D2C_SHOWCASE_SETS[0];
  const result = computeQuoteBreakdown([
    {
      numericPrice: set.pricing.setPrice,
      quantity: 1,
      originalUnitPrice: set.pricing.individualTotal,
    },
    {
      numericPrice: 10000,
      quantity: 1,
    },
  ]);

  assert.equal(result.subtotal, set.pricing.setPrice + 10000);
  assert.equal(result.originalSubtotal, set.pricing.individualTotal + 10000);
  assert.equal(result.setSavingsTotal, set.pricing.discountAmount);
  assert.equal(result.deliveryFee, 0);
  assert.equal(result.gstAmount, Math.round(result.subtotal * 0.18));
});
