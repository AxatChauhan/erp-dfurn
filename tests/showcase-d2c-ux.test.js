const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('filterProductsByQuery handles exact matches, synonyms, and typo tolerance', () => {
  const { filterProductsByQuery } = require(path.join(
    ROOT,
    'src/components/showcase/searchUtils.ts'
  ));

  const sample = [
    {
      id: 'olive-sofa',
      name: 'Serene Curve Modular Sofa',
      category: 'Living',
      collectionCategory: 'Sofas',
      materials: 'Kiln-dried hardwood, boucle fabric',
      tagline: 'Three-module architectural living sofa',
    },
    {
      id: 'terracotta-daybed',
      name: 'Shaan Hexa Outdoor Daybed',
      category: 'Outdoor',
      collectionCategory: 'Loungers',
      materials: 'TIG-welded aluminum, acrylic cushion',
      tagline: 'All-weather patio lounge island',
    },
    {
      id: 'round-table',
      name: 'Kiya Wood & Wire Table',
      category: 'Outdoor',
      collectionCategory: 'Outdoor Tables',
      materials: 'Solid acacia wood, powder-coated steel',
      tagline: 'Coastal dining and terrace table',
    },
  ];

  assert.equal(filterProductsByQuery(sample, 'sofa')[0].id, 'olive-sofa');
  assert.equal(filterProductsByQuery(sample, 'couch')[0].id, 'olive-sofa');
  assert.equal(filterProductsByQuery(sample, 'recliner')[0].id, 'terracotta-daybed');
  assert.equal(filterProductsByQuery(sample, 'sfoa')[0].id, 'olive-sofa');
  assert.equal(filterProductsByQuery(sample, '').length, 3);
});

test('quotePricing computes delivery threshold, 18% GST, validation, and pincode suggestions', () => {
  const {
    computeQuoteBreakdown,
    suggestLocations,
    validateQuoteField,
  } = require(path.join(ROOT, 'src/components/showcase/quotePricing.ts'));

  const low = computeQuoteBreakdown([{ numericPrice: 20000, quantity: 1 }]);
  assert.equal(low.deliveryFee, 2500);
  assert.equal(low.freeDeliveryRemaining, 30000);
  assert.equal(low.gstAmount, Math.round((20000 + 2500) * 0.18));

  const high = computeQuoteBreakdown([{ numericPrice: 60000, quantity: 1 }]);
  assert.equal(high.deliveryFee, 0);
  assert.equal(high.freeDeliveryRemaining, 0);

  assert.ok(suggestLocations('400050').length >= 1);
  assert.equal(validateQuoteField('email', 'test@dfurn.in').valid, true);
  assert.equal(validateQuoteField('email', 'bad').valid, false);
  assert.equal(validateQuoteField('pincode', '400001').valid, true);
});

test('computeClampedOriginVars clamps coordinates safely inside viewport', () => {
  const { computeClampedOriginVars } = require(path.join(
    ROOT,
    'src/components/showcase/originUtils.ts'
  ));

  const vars = computeClampedOriginVars(
    { x: 10, y: 5, width: 40, height: 40, timestamp: 1 },
    { width: 1440, height: 900 },
    'dialog'
  );
  assert.equal(vars['--ox-pct'], '8.0%');
  assert.equal(vars['--oy-pct'], '8.0%');
});
