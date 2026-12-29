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

test('Task 11 RED: customer session signing, verification, and sessionKey invalidation', () => {
  const mod = require(path.join(ROOT, 'src/lib/d2c/customer-session.ts'));

  assert.equal(mod.D2C_CUSTOMER_SESSION_COOKIE, 'df_d2c_session');
  assert.equal(mod.normalizeIndianMobile('+91 98765 43210'), '9876543210');
  assert.equal(mod.normalizeIndianMobile('12345'), null);

  const token = mod.signCustomerSessionToken({
    customerId: 'cust_123',
    mobile: '9876543210',
    sessionKey: 'sk_v1',
  });
  assert.ok(token.includes('.'), 'signed token must contain payload.sig');

  const verified = mod.verifyCustomerSessionToken(token);
  assert.ok(verified);
  assert.equal(verified.customerId, 'cust_123');
  assert.equal(verified.mobile, '9876543210');
  assert.equal(mod.isSessionKeyCurrent(verified, 'sk_v1'), true);
  assert.equal(mod.isSessionKeyCurrent(verified, 'sk_v2_rotated'), false);

  const tampered = `${token.slice(0, -4)}aaaa`;
  assert.equal(mod.verifyCustomerSessionToken(tampered), null);
});

test('Task 11 RED: OTP hashing, rate-limit cooldown, attempt ceiling, and 24h self-cancel', () => {
  const mod = require(path.join(ROOT, 'src/lib/d2c/customer-session.ts'));

  const hash = mod.hashOtp('9876543210', '482910');
  assert.equal(mod.verifyOtpHash('9876543210', '482910', hash), true);
  assert.equal(mod.verifyOtpHash('9876543210', '000000', hash), false);

  const okSend = mod.evaluateOtpSendEligibility({ recentHourCount: 2, lastSentMs: Date.now() - 45_000 });
  assert.equal(okSend.allowed, true);

  const tooFast = mod.evaluateOtpSendEligibility({ recentHourCount: 1, lastSentMs: Date.now() - 5_000 });
  assert.equal(tooFast.allowed, false);

  const rateLimited = mod.evaluateOtpSendEligibility({ recentHourCount: 3, lastSentMs: Date.now() - 120_000 });
  assert.equal(rateLimited.allowed, false);

  assert.equal(mod.evaluateOtpVerifyAttempt({ attempts: 4, expiresAtMs: Date.now() + 60_000 }).allowed, true);
  assert.equal(mod.evaluateOtpVerifyAttempt({ attempts: 5, expiresAtMs: Date.now() + 60_000 }).allowed, false);
  assert.equal(mod.evaluateOtpVerifyAttempt({ attempts: 0, expiresAtMs: Date.now() - 1_000 }).allowed, false);

  const now = new Date('2026-12-23T12:00:00Z');
  assert.equal(mod.canCustomerSelfCancel('awaiting_payment', new Date('2026-12-23T01:00:00Z'), now), true);
  assert.equal(mod.canCustomerSelfCancel('confirmed', new Date('2026-12-22T20:00:00Z'), now), true);
  assert.equal(mod.canCustomerSelfCancel('confirmed', new Date('2026-12-22T10:00:00Z'), now), false);
  assert.equal(mod.canCustomerSelfCancel('in_production', new Date('2026-12-23T11:00:00Z'), now), false);
});

test('Security: guest order access token prevents cross-order enumeration', () => {
  const mod = require(path.join(ROOT, 'src/lib/d2c/customer-session.ts'));

  const tok = mod.signOrderAccessToken('DFW-100042');
  assert.equal(mod.verifyOrderAccessToken(tok, 'DFW-100042'), true);
  assert.equal(mod.verifyOrderAccessToken(tok, 'DFW-100043'), false);
  assert.equal(mod.verifyOrderAccessToken(`${tok}x`, 'DFW-100042'), false);
  assert.equal(mod.verifyOrderAccessToken('', 'DFW-100042'), false);
});

test('Task 8 RED: validateCheckoutMobileAuth enforces verified OTP customer mobile match', () => {
  const mod = require(path.join(ROOT, 'src/lib/d2c/customer-session.ts'));

  assert.equal(
    mod.validateCheckoutMobileAuth({ sessionMobile: null, requestMobile: '9876543210' }).ok,
    false
  );
  assert.equal(
    mod.validateCheckoutMobileAuth({ sessionMobile: '9876543210', requestMobile: '9123456789' }).ok,
    false
  );
  assert.equal(
    mod.validateCheckoutMobileAuth({ sessionMobile: '+91 9876543210', requestMobile: '9876543210' }).ok,
    true
  );
});
