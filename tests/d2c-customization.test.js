const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const custPath = path.join(ROOT, 'src/components/showcase/d2cCustomizationOptions.ts');

test('d2cCustomizationOptions exposes weaves, ropes, frames, cushions, and clean labels without em dashes', () => {
  const {
    WEAVE_ROPE_STYLES,
    ROPE_WEAVE_COLORS,
    FRAME_FINISH_OPTIONS,
    CUSHION_PROFILE_OPTIONS,
    formatCustomConfigLabel,
    selectRelatedProducts,
  } = require(custPath);

  assert.ok(WEAVE_ROPE_STYLES.length >= 4);
  assert.ok(ROPE_WEAVE_COLORS.length >= 5);
  assert.ok(FRAME_FINISH_OPTIONS.length >= 4);
  assert.ok(CUSHION_PROFILE_OPTIONS.length >= 3);

  const label = formatCustomConfigLabel({
    swatchName: 'Moss Olive Boucle',
    weaveStyle: 'Star Rope (7mm)',
    weaveColor: 'Warm Taupe',
    frameFinish: 'Natural Teak',
    cushionFeel: 'Quick-Dry Monsoon',
  });
  assert.equal(
    label,
    'Moss Olive Boucle · Star Rope (7mm) (Warm Taupe) · Natural Teak · Quick-Dry Monsoon'
  );
  assert.ok(!label.includes('—'));

  const catalog = [
    { id: 'a', primaryCategories: ['living'], rangeSlug: 'sofas', pairsWithIds: ['b'] },
    { id: 'b', primaryCategories: ['outdoor'], rangeSlug: 'outdoor-tables', pairsWithIds: [] },
    { id: 'c', primaryCategories: ['living'], rangeSlug: 'chairs', pairsWithIds: [] },
    { id: 'd', primaryCategories: ['outdoor'], rangeSlug: 'outdoor-chairs', pairsWithIds: [] },
  ];
  const rec = selectRelatedProducts(catalog[0], catalog, ['d', 'a'], 'recommended', 3);
  assert.equal(rec.length, 3);
  assert.equal(rec[0].id, 'b');
  assert.ok(!rec.some((p) => p.id === 'a'));

  const recent = selectRelatedProducts(catalog[0], catalog, ['d', 'a', 'c'], 'recently-viewed', 4);
  assert.deepEqual(
    recent.map((p) => p.id),
    ['d', 'c']
  );
});

test('CUSTOMIZATION_DIMENSIONS and bespoke size presets expose 5 customization dimensions, performance specs, and combo counts', () => {
  const {
    CUSTOMIZATION_DIMENSIONS,
    BESPOKE_SIZE_PRESETS,
    computeTotalCombinationCount,
  } = require(custPath);

  assert.equal(CUSTOMIZATION_DIMENSIONS.length, 5);
  for (const dim of CUSTOMIZATION_DIMENSIONS) {
    assert.ok(dim.proofBadges.length >= 3, `expected >= 3 proof badges in ${dim.id}`);
    assert.ok(dim.swatches.length >= 6, `expected >= 6 swatches in ${dim.id}`);
    assert.ok(!JSON.stringify(dim).includes('\u2014'));
  }

  assert.ok(BESPOKE_SIZE_PRESETS.length >= 4);
  assert.ok(computeTotalCombinationCount() >= 600);
});
