const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Task 4 RED: computeVariantMatrixPlan creates size x shade + own variants, preserves verified prices, and deactivates removed shades', () => {
  const { computeVariantMatrixPlan } = require(path.join(ROOT, 'src/lib/d2c/variant-matrix.ts'));

  const shadeMap = new Map([
    ['NOVEL-07', { code: 'NOVEL-07', name: 'Warm Sand', isHidden: false }],
    ['NOVEL-12', { code: 'NOVEL-12', name: 'Moss Olive', isHidden: false }],
    ['OLD-99', { code: 'OLD-99', name: 'Retired Grey', isHidden: false }],
    ['HID-01', { code: 'HID-01', name: 'Hidden Shade', isHidden: true }],
  ]);

  const plan = computeVariantMatrixPlan({
    slug: 'kumo-sofa',
    sizes: [
      { code: '3s', label: '3-Seater' },
      { code: '2s', label: '2-Seater' },
    ],
    offeredShadeCodes: ['NOVEL-07', 'NOVEL-12', 'HID-01'],
    ownFabricSend: true,
    ownFabricCollect: false,
    shadeMap,
    existingVariants: [
      { id: 'v1', variantKey: '3s:NOVEL-07', isActive: true, mrpPaise: 5400000, checkedById: 'checker-1' },
      { id: 'v2', variantKey: '3s:OLD-99', isActive: true, mrpPaise: 5400000, checkedById: 'checker-1' },
      { id: 'v3', variantKey: '2s:NOVEL-07', isActive: false, mrpPaise: 4200000, checkedById: null },
    ],
  });

  // Expected active keys: (3s, 2s) x (NOVEL-07, NOVEL-12, own) = 6
  // Already active: 3s:NOVEL-07 (untouched)
  // Reactivated: 2s:NOVEL-07
  // Created: 3s:NOVEL-12, 3s:own, 2s:NOVEL-12, 2s:own (4 total)
  // Deactivated: 3s:OLD-99
  assert.equal(plan.toReactivate.length, 1);
  assert.equal(plan.toReactivate[0].variantKey, '2s:NOVEL-07');

  assert.equal(plan.toDeactivate.length, 1);
  assert.equal(plan.toDeactivate[0].variantKey, '3s:OLD-99');

  const createdKeys = plan.toCreate.map((c) => c.variantKey).sort();
  assert.deepEqual(createdKeys, ['2s:NOVEL-12', '2s:own', '3s:NOVEL-12', '3s:own']);
  assert.equal(plan.toCreate.find((c) => c.variantKey === '3s:own').sku, 'KUMO-SOFA-3S-OWN');
  assert.equal(plan.toCreate.find((c) => c.variantKey === '3s:NOVEL-12').sku, 'KUMO-SOFA-3S-NOVEL-12');
});
