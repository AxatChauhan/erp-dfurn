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

test('Task 9 RED: bundle set requires 2 to 6 pieces, vehicle renewal flags <= 30d, DPDP overdue > dueAt', () => {
  const {
    validateBundleSetPieces,
    checkAssetExpiryStatus,
    isDpdpOverdue,
  } = require(path.join(ROOT, 'src/lib/d2c/ops-rules.ts'));

  assert.equal(validateBundleSetPieces([{ slug: 'a', qty: 1 }]).ok, false);
  assert.equal(
    validateBundleSetPieces([
      { slug: 'a', qty: 1 },
      { slug: 'b', qty: 1 },
    ]).ok,
    true
  );

  assert.equal(checkAssetExpiryStatus('2026-12-20', '2026-12-23'), 'expired');
  assert.equal(checkAssetExpiryStatus('2027-01-10', '2026-12-23'), 'soon');
  assert.equal(checkAssetExpiryStatus('2027-06-10', '2026-12-23'), 'ok');

  assert.equal(
    isDpdpOverdue(new Date('2026-12-20T00:00:00Z'), 'open', new Date('2026-12-23T00:00:00Z')),
    true
  );
  assert.equal(
    isDpdpOverdue(new Date('2026-12-20T00:00:00Z'), 'done', new Date('2026-12-23T00:00:00Z')),
    false
  );
});

test('Task 10 RED: computeRetentionAndFunnelMetrics calculates bounce rate, funnel conversion, repeat buyers, and CLV', () => {
  const { computeRetentionAndFunnelMetrics } = require(path.join(
    ROOT,
    'src/lib/d2c/analytics-rules.ts'
  ));

  const metrics = computeRetentionAndFunnelMetrics({
    sessions: [
      { id: 's1', visitorId: 'v1', pageCount: 1, convertedOrderId: null }, // bounce
      { id: 's2', visitorId: 'v1', pageCount: 4, convertedOrderId: 'DFW-100001' }, // returning visitor + converted
      { id: 's3', visitorId: 'v2', pageCount: 3, convertedOrderId: 'DFW-100002' },
      { id: 's4', visitorId: 'v3', pageCount: 2, convertedOrderId: null },
    ],
    events: [
      { sessionId: 's2', eventType: 'product_view' },
      { sessionId: 's2', eventType: 'add_to_cart' },
      { sessionId: 's2', eventType: 'begin_checkout' },
      { sessionId: 's2', eventType: 'purchase' },
      { sessionId: 's3', eventType: 'product_view' },
      { sessionId: 's3', eventType: 'add_to_cart' },
      { sessionId: 's3', eventType: 'begin_checkout' },
      { sessionId: 's3', eventType: 'purchase' },
      { sessionId: 's4', eventType: 'product_view' },
      { sessionId: 's4', eventType: 'search_zero_result', searchQuery: 'velvet ottoman' },
    ],
    paidOrders: [
      { id: 'DFW-100001', customerKey: '9876543210', netPaise: 4000000, placedAt: new Date('2026-11-15T10:00:00Z') },
      { id: 'DFW-100003', customerKey: '9876543210', netPaise: 2000000, placedAt: new Date('2026-12-20T10:00:00Z') },
      { id: 'DFW-100002', customerKey: '9123456789', netPaise: 3000000, placedAt: new Date('2026-12-22T10:00:00Z') },
    ],
  });

  assert.equal(metrics.totalSessions, 4);
  assert.equal(metrics.uniqueVisitors, 3);
  assert.equal(metrics.returningVisitorPct, 33); // 1 of 3 visitors (v1) has >1 session
  assert.equal(metrics.bounceRatePct, 25); // 1 of 4 sessions has pageCount === 1
  assert.equal(metrics.funnel.productViewSessions, 3);
  assert.equal(metrics.funnel.addToCartSessions, 2);
  assert.equal(metrics.funnel.checkoutSessions, 2);
  assert.equal(metrics.funnel.purchaseSessions, 2);
  assert.equal(metrics.repeatBuyerPct, 50); // 1 of 2 buyers has 2 orders
  assert.equal(metrics.avgCustomerLtvPaise, 4500000); // 90,00,000 / 2 buyers
  assert.equal(metrics.zeroResultSearches[0].query, 'velvet ottoman');
});
