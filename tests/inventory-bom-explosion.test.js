const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Task 2 RED: computeMaterialBalances tracks onHand, reserved, and available accurately', () => {
  const { computeMaterialBalances } = require(path.join(ROOT, 'src/lib/inventory/bom-rules.ts'));

  const map = computeMaterialBalances([
    { materialId: 'm1', qty: 20, entryType: 'INWARD', unitCostPaise: 50000 },
    { materialId: 'm1', qty: -4, entryType: 'CONSUME', unitCostPaise: 50000 },
    { materialId: 'm1', qty: -3, entryType: 'RESERVE', unitCostPaise: 0 },
    { materialId: 'm1', qty: 1, entryType: 'RELEASE', unitCostPaise: 0 },
  ]);

  const bal = map.get('m1');
  assert.ok(bal);
  assert.equal(bal.onHand, 16);
  assert.equal(bal.reserved, 2);
  assert.equal(bal.available, 14);
});

test('Task 2 RED: calculateOrderMaterialRequirements splits FG stock first and flags shortages and low stock', () => {
  const { calculateOrderMaterialRequirements } = require(path.join(ROOT, 'src/lib/inventory/bom-rules.ts'));

  const result = calculateOrderMaterialRequirements({
    lines: [
      {
        slug: 'kumo-sofa',
        sku: 'KUMO-SOFA-3S-NOVEL-07',
        title: 'Kumo 3-Seater Sofa',
        qty: 3,
        sizeCode: '3s',
        shadeCode: 'NOVEL-07',
        isOwnFabric: false,
        fgFreeQty: 2, // 2 covered by FG, only 1 unit needs MTO raw materials
        fabricMetersPerUnit: 8,
        bomParts: [
          { code: 'P01', name: '18mm Ply Frame', materialCode: 'RM-PLY-18', qtyPerUnit: 3 },
          { code: 'P02', name: 'High Resilience Foam', materialCode: 'RM-FOAM-HR', qtyPerUnit: 4 },
        ],
        shadeMaterialCodes: ['RM-FAB-NOVEL07'],
      },
    ],
    materials: [
      {
        id: 'mat-ply',
        code: 'RM-PLY-18',
        name: '18mm Commercial Plywood',
        uom: 'Sheets',
        reorderLevel: 10,
        minOrderQty: 5,
        leadTimeDays: 3,
        unitCostPaise: 180000,
        availableQty: 12, // 12 - 3 = 9 <= 10 (belowReorder, no shortage)
      },
      {
        id: 'mat-foam',
        code: 'RM-FOAM-HR',
        name: 'HR 40D Foam Block',
        uom: 'Blocks',
        reorderLevel: 6,
        minOrderQty: 10,
        leadTimeDays: 4,
        unitCostPaise: 95000,
        availableQty: 2, // 2 - 4 => shortage 2, needsOrder = true, recommended = 10
      },
      {
        id: 'mat-fab',
        code: 'RM-FAB-NOVEL07',
        name: 'Novel 07 Boucle Fabric',
        uom: 'Meters',
        reorderLevel: 15,
        minOrderQty: 20,
        leadTimeDays: 7,
        unitCostPaise: 75000,
        availableQty: 5, // 5 - 8 => shortage 3, needsOrder = true
      },
    ],
  });

  assert.equal(result.fgCoveredUnits, 2);
  assert.equal(result.mtoUnits, 1);
  assert.equal(result.hasShortage, true);
  assert.equal(result.shortageCount, 2);
  assert.equal(result.lowStockCount, 3);

  const ply = result.materialsRequired.find((m) => m.code === 'RM-PLY-18');
  assert.equal(ply.requiredQty, 3);
  assert.equal(ply.shortageQty, 0);
  assert.equal(ply.needsOrder, false);
  assert.equal(ply.belowReorder, true);

  const foam = result.materialsRequired.find((m) => m.code === 'RM-FOAM-HR');
  assert.equal(foam.requiredQty, 4);
  assert.equal(foam.shortageQty, 2);
  assert.equal(foam.needsOrder, true);
  assert.equal(foam.recommendedOrderQty, 10);

  const fab = result.materialsRequired.find((m) => m.code === 'RM-FAB-NOVEL07');
  assert.equal(fab.requiredQty, 8);
  assert.equal(fab.shortageQty, 3);
  assert.equal(fab.needsOrder, true);
});
