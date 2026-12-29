const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Task 3 RED: buildOrderArrivalAlertPayload formats shortage and low-stock items without em dashes', () => {
  const { buildOrderArrivalAlertPayload } = require(path.join(ROOT, 'src/lib/d2c/order-arrival-rules.ts'));

  const payload = buildOrderArrivalAlertPayload({
    orderId: 'DFW-100042',
    customerName: 'Aarav Mehta',
    totalPaise: 8450000,
    evaluation: {
      fgCoveredUnits: 1,
      mtoUnits: 2,
      hasShortage: true,
      shortageCount: 1,
      lowStockCount: 2,
      unmappedLines: [],
      materialsRequired: [
        {
          materialId: 'm1',
          code: 'RM-FAB-NOVEL07',
          name: 'Novel 07 Boucle Fabric',
          uom: 'Meters',
          requiredQty: 16,
          availableQty: 6,
          remainingAfter: -10,
          reorderLevel: 15,
          shortageQty: 10,
          recommendedOrderQty: 20,
          needsOrder: true,
          belowReorder: true,
          leadTimeDays: 7,
          usedByProducts: ['Kumo Sofa'],
        },
        {
          materialId: 'm2',
          code: 'RM-PLY-18',
          name: '18mm Commercial Plywood',
          uom: 'Sheets',
          requiredQty: 4,
          availableQty: 10,
          remainingAfter: 6,
          reorderLevel: 8,
          shortageQty: 0,
          recommendedOrderQty: 0,
          needsOrder: false,
          belowReorder: true,
          leadTimeDays: 3,
          usedByProducts: ['Kumo Sofa'],
        },
      ],
    },
  });

  assert.equal(payload.kind, 'LOW_STOCK_ALERT');
  assert.ok(payload.title.includes('DFW-100042'));
  assert.ok(payload.title.includes('1 shortage'));
  assert.ok(payload.body.includes('Order: Novel 07 Boucle Fabric (short 10 Meters, order 20 Meters)'));
  assert.ok(payload.body.includes('Low stock: 18mm Commercial Plywood'));
  assert.equal(payload.title.includes('—'), false, 'No em dashes allowed');
  assert.equal(payload.body.includes('—'), false, 'No em dashes allowed');
});
