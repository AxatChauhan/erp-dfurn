const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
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

test('Task 12 RED: Razorpay webhook HMAC verification and settlement classification', () => {
  const mod = require(path.join(ROOT, 'src/lib/d2c/checkout-rules.ts'));

  const secret = 'rzp_whsec_test_123';
  const payload = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 4290000 } } } });
  const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  assert.equal(mod.verifyRazorpayWebhookSignature(payload, validSig, secret), true);
  assert.equal(mod.verifyRazorpayWebhookSignature(payload, 'deadbeef', secret), false);

  const now = new Date('2026-12-23T12:00:00Z');
  assert.equal(
    mod.evaluatePaymentSettlement({
      expectedPaise: 4290000,
      capturedPaise: 4290000,
      orderStatus: 'placed',
      expiresAt: new Date('2026-12-24T12:00:00Z'),
      now,
    }),
    'paid'
  );

  assert.equal(
    mod.evaluatePaymentSettlement({
      expectedPaise: 4290000,
      capturedPaise: 4000000,
      orderStatus: 'placed',
      expiresAt: new Date('2026-12-24T12:00:00Z'),
      now,
    }),
    'amount_mismatch'
  );

  assert.equal(
    mod.evaluatePaymentSettlement({
      expectedPaise: 4290000,
      capturedPaise: 4290000,
      orderStatus: 'expired',
      expiresAt: new Date('2026-12-22T12:00:00Z'),
      now,
    }),
    'late'
  );
});

test('Task 12 RED: slot capacity advisory guard, 48h unpaid expiry, and DFW order ID format', () => {
  const mod = require(path.join(ROOT, 'src/lib/d2c/checkout-rules.ts'));

  assert.equal(mod.generateD2cOrderId(1), 'DFW-100001');
  assert.equal(mod.generateD2cOrderId(42), 'DFW-100042');
  assert.doesNotThrow(() => mod.assertSlotHasCapacity(1, 2));
  assert.throws(() => mod.assertSlotHasCapacity(2, 2), /SLOT_FULL/);

  const now = new Date('2026-12-23T12:00:00Z');
  assert.equal(
    mod.isUnpaidOrderExpired(
      { status: 'awaiting_payment', flag: null, expiresAt: new Date('2026-12-23T11:59:00Z') },
      now
    ),
    true
  );
  assert.equal(
    mod.isUnpaidOrderExpired(
      { status: 'awaiting_payment', flag: 'amount_mismatch', expiresAt: new Date('2026-12-23T11:00:00Z') },
      now
    ),
    false
  );
  assert.equal(
    mod.isUnpaidOrderExpired(
      { status: 'confirmed', flag: null, expiresAt: new Date('2026-12-23T11:00:00Z') },
      now
    ),
    false
  );
});
