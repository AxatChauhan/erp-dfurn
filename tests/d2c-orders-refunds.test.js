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
        if (specifier.startsWith('@/')) {
          const base = path.resolve(__dirname, '..', 'src', specifier.slice(2));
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

const ROOT = path.resolve(__dirname, '..');

test('Task 8 RED: flagged orders block status advancement and non-SUPER_ADMIN refunds cap at ₹5,000', () => {
  const {
    validateOrderTransition,
    validateRefundAuthority,
    buildDocumentSnapshot,
  } = require(path.join(ROOT, 'src/lib/d2c/order-rules.ts'));

  const flagged = validateOrderTransition({ status: 'confirmed', flag: 'amount_mismatch' }, 'in_production');
  assert.equal(flagged.ok, false);

  const valid = validateOrderTransition({ status: 'confirmed', flag: null }, 'in_production');
  assert.equal(valid.ok, true);

  const mgrOverCap = validateRefundAuthority('MANAGER', 600000);
  assert.equal(mgrOverCap.ok, false);
  assert.equal(mgrOverCap.status, 403);

  const adminOverCap = validateRefundAuthority('SUPER_ADMIN', 5000000);
  assert.equal(adminOverCap.ok, true);

  const snap = buildDocumentSnapshot({
    kind: 'invoice',
    orderId: 'DFW-100001',
    customerName: 'Aarav Patel',
    mobile: '9876543210',
    buyerGstin: '24AAAAA0000A1Z5',
    sellerLegalName: "D'furn Modular Systems",
    sellerGstin: '24BBBBB1111B1Z2',
    sellerStateCode: '24',
    sellerAddress: 'Ahmedabad, Gujarat',
    buyerStateCode: '24',
    addressLine: 'Bodakdev, Ahmedabad 380054',
    totalPaise: 4290000,
    lines: [
      { title: 'Kumo sofa', hsnCode: '9401', qty: 1, linePaise: 4290000, shadeName: 'Saddle Clay', sizeLabel: '3-Seater' },
    ],
  });

  assert.equal(snap.gst.taxablePaise + snap.gst.cgstPaise + snap.gst.sgstPaise, 4290000);
  assert.equal(JSON.stringify(snap).includes('\u2014'), false);
});

test('Task 9 RED: mapErpJobStatusToD2cStage maps ERP job production states to D2C tracking stages', () => {
  const { mapErpJobStatusToD2cStage } = require(path.join(ROOT, 'src/lib/d2c/order-rules.ts'));

  assert.deepEqual(mapErpJobStatusToD2cStage({ status: 'In Progress', productionStatus: 'In Production' }), {
    d2cStatus: 'in_production',
    stageIndex: 2,
  });
  assert.deepEqual(mapErpJobStatusToD2cStage({ status: 'In Progress', productionStatus: 'Ready for Dispatch' }), {
    d2cStatus: 'ready_to_ship',
    stageIndex: 4,
  });
  assert.deepEqual(mapErpJobStatusToD2cStage({ status: 'Completed', productionStatus: 'Completed' }), {
    d2cStatus: 'installed',
    stageIndex: 6,
  });
});
