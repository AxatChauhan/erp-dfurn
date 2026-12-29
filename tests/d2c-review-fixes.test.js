const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

if (typeof Module.registerHooks === 'function') {
  Module.registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        if (specifier.startsWith('@/')) {
          const base = path.resolve(ROOT, 'src', specifier.slice(2));
          for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
            if (fs.existsSync(candidate)) {
              return { url: pathToFileURL(candidate).href, shortCircuit: true };
            }
          }
        }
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

test('Review Fix C1 RED: specs helpers normalize {name, kind, value}, apply hiddenSpecs, and include extraSpecs', () => {
  const { buildEffectiveProductSpecs } = require(path.join(ROOT, 'src/lib/d2c/spec-helpers.ts'));

  const specs = buildEffectiveProductSpecs({
    masterSpecsJson: [
      { name: 'Frame', kind: 'fixed', value: 'Kiln-dried Teak' },
      { name: 'Legs', kind: 'fixed', value: 'Powder-coated Steel' },
    ],
    specsValuesJson: { Frame: 'Seasoned Burma Teak' },
    hiddenSpecs: ['Legs'],
    extraSpecsJson: [{ name: 'Cushion Density', kind: 'fixed', value: '40D HR Foam' }],
  });

  assert.deepEqual(specs, [
    { label: 'Frame', value: 'Seasoned Burma Teak' },
    { label: 'Cushion Density', value: '40D HR Foam' },
  ]);
});

test('Review Fix C2 RED: shouldResetVariantVerification keeps verification intact when only erpVariantId changes', () => {
  const { shouldResetVariantVerification } = require(path.join(ROOT, 'src/lib/d2c/catalog-admin-rules.ts'));

  assert.equal(
    shouldResetVariantVerification({
      existing: { mrpPaise: 4500000, discountPct: 10 },
      nextMrpPaise: 4500000,
      nextDiscountPct: 10,
    }),
    false
  );

  assert.equal(
    shouldResetVariantVerification({
      existing: { mrpPaise: 4500000, discountPct: 10 },
      nextMrpPaise: 4600000,
      nextDiscountPct: 10,
    }),
    true
  );

  assert.equal(
    shouldResetVariantVerification({
      existing: null,
      nextMrpPaise: 4500000,
      nextDiscountPct: 10,
    }),
    true
  );
});

test('Review Fix C3 RED: mergeCartSyncItems preserves DB cart items when local cart is empty', () => {
  const { mergeCartSyncItems } = require(path.join(ROOT, 'src/lib/d2c/cart-sync.ts'));

  const merged = mergeCartSyncItems(
    [],
    [{ slug: 'kumo-sofa', sizeCode: '3s', shadeCode: 'NOVEL-07', swatchName: 'Sand', qty: 2 }]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].qty, 2);

  const combined = mergeCartSyncItems(
    [{ slug: 'kumo-sofa', sizeCode: '3s', shadeCode: 'NOVEL-07', swatchName: 'Sand', qty: 1 }],
    [{ slug: 'kumo-sofa', sizeCode: '3s', shadeCode: 'NOVEL-07', swatchName: 'Sand', qty: 2 }]
  );
  assert.equal(combined[0].qty, 3);
});

test('Review Fix C4 RED: uploadD2cMedia fails loudly when Supabase returns non-2xx instead of falling back to disk', async () => {
  const { assertSupabaseUploadOk } = require(path.join(ROOT, 'src/lib/d2c/storage.ts'));

  assert.throws(() => assertSupabaseUploadOk(false, 403, 'Bucket not public'), /Supabase storage upload failed \(403\)/);
  assert.doesNotThrow(() => assertSupabaseUploadOk(true, 200, ''));
});

test('Review Fix I1 RED: evaluateOrderRawMaterials decrements FG free pool across lines sharing a SKU', () => {
  const { calculateOrderMaterialRequirements } = require(path.join(ROOT, 'src/lib/inventory/bom-rules.ts'));

  // Two lines with same SKU (qty 2 + qty 2 = 4) and only 3 FG units available
  // Simulate sequential allocation via consumeFgFromPool helper
  const { allocateFgFromPool } = require(path.join(ROOT, 'src/lib/inventory/bom-rules.ts'));
  const pool = new Map([['KUMO-3S-NOVEL-07', 3]]);
  const first = allocateFgFromPool(pool, 'KUMO-3S-NOVEL-07', 2);
  const second = allocateFgFromPool(pool, 'KUMO-3S-NOVEL-07', 2);

  assert.equal(first, 2);
  assert.equal(second, 1); // total allocated = 3, never 4

  const evalRes = calculateOrderMaterialRequirements({
    lines: [
      {
        slug: 'kumo-sofa',
        sku: 'KUMO-3S-NOVEL-07',
        title: 'Kumo Sofa',
        qty: 2,
        sizeCode: '3s',
        shadeCode: 'NOVEL-07',
        isOwnFabric: false,
        fgFreeQty: first,
        bomParts: [{ materialCode: 'RM-PLY', qtyPerUnit: 2 }],
      },
      {
        slug: 'kumo-sofa',
        sku: 'KUMO-3S-NOVEL-07',
        title: 'Kumo Sofa',
        qty: 2,
        sizeCode: '3s',
        shadeCode: 'NOVEL-07',
        isOwnFabric: false,
        fgFreeQty: second,
        bomParts: [{ materialCode: 'RM-PLY', qtyPerUnit: 2 }],
      },
    ],
    materials: [
      {
        id: 'm1',
        code: 'RM-PLY',
        name: 'Ply',
        uom: 'Sheets',
        reorderLevel: 5,
        minOrderQty: 5,
        leadTimeDays: 3,
        unitCostPaise: 1000,
        availableQty: 10,
      },
    ],
  });
  assert.equal(evalRes.fgCoveredUnits, 3);
  assert.equal(evalRes.mtoUnits, 1);
  assert.equal(evalRes.materialsRequired[0].requiredQty, 2);
});

test('Review Fix I3 RED: selectVerifiedVariantForCheckout refuses unverified requested size/shade instead of fallback', () => {
  const { selectVerifiedVariantForCheckout } = require(path.join(ROOT, 'src/lib/d2c/checkout-rules.ts'));

  const verifiedOnly = [
    { sizeCode: '2s', shadeCode: 'NOVEL-07', isOwnFabric: false },
  ];

  // Requested 3s:NOVEL-07 is NOT in verified list -> must refuse, not fall back to 2s!
  const missingSize = selectVerifiedVariantForCheckout(verifiedOnly, {
    sizeCode: '3s',
    shadeCode: 'NOVEL-07',
  });
  assert.equal(missingSize, null);

  // Requested 2s:NOVEL-07 matches -> returns it
  const valid = selectVerifiedVariantForCheckout(verifiedOnly, {
    sizeCode: '2s',
    shadeCode: 'NOVEL-07',
  });
  assert.ok(valid);
  assert.equal(valid.sizeCode, '2s');
});
