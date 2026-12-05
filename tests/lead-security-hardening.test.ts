import test from 'node:test';
import assert from 'node:assert/strict';
import { verifySessionToken, signSessionToken } from '../src/lib/session';
import { assertSafeWebhookUrl, verifyTelephonyDeviceAuth } from '../src/lib/telephony/webhook-security';

test('Security 1: verifySessionToken rejects unsigned legacy token-* strings', async () => {
  assert.equal(await verifySessionToken('token-admin'), null);
  assert.equal(await verifySessionToken('token-sales'), null);
  assert.equal(await verifySessionToken('token-lead_analyst_1'), null);
  assert.equal(await verifySessionToken('token-lead_analyst_2'), null);

  const valid = await signSessionToken({
    userId: 'u-1',
    username: 'tester',
    name: 'Tester',
    role: 'LEAD_ANALYST',
    employeeId: null,
  });
  const verified = await verifySessionToken(valid);
  assert.ok(verified, 'Cryptographically signed token must verify');
  assert.equal(verified?.role, 'LEAD_ANALYST');
});

test('Security 2: assertSafeWebhookUrl blocks SSRF targets and allows valid public webhooks', () => {
  assert.throws(() => assertSafeWebhookUrl('http://169.254.169.254/latest/meta-data'), /blocked|private|loopback|invalid/i);
  assert.throws(() => assertSafeWebhookUrl('http://127.0.0.1:8080/dial'), /blocked|private|loopback|invalid/i);
  assert.throws(() => assertSafeWebhookUrl('http://localhost:3000/api/users'), /blocked|private|loopback|invalid/i);
  assert.throws(() => assertSafeWebhookUrl('file:///etc/passwd'), /protocol|http/i);

  const prevLan = process.env.ALLOW_LAN_TELEPHONY_WEBHOOK;
  process.env.ALLOW_LAN_TELEPHONY_WEBHOOK = 'false';
  assert.throws(() => assertSafeWebhookUrl('http://192.168.1.50:8080/dial'), /blocked|private|lan/i);

  process.env.ALLOW_LAN_TELEPHONY_WEBHOOK = 'true';
  const lanUrl = assertSafeWebhookUrl('http://192.168.1.50:8080/dial');
  assert.equal(lanUrl.hostname, '192.168.1.50');

  if (prevLan === undefined) delete process.env.ALLOW_LAN_TELEPHONY_WEBHOOK;
  else process.env.ALLOW_LAN_TELEPHONY_WEBHOOK = prevLan;

  const publicUrl = assertSafeWebhookUrl('https://relay.dfurn.example/dial');
  assert.equal(publicUrl.hostname, 'relay.dfurn.example');
});

test('Security 3: verifyTelephonyDeviceAuth rejects unauthenticated requests and accepts valid device secret', async () => {
  const prevSecret = process.env.TELEPHONY_DEVICE_SECRET;
  process.env.TELEPHONY_DEVICE_SECRET = 'dfurn-test-device-secret-2026';

  try {
    const anonReq = new Request('http://localhost/api/telephony/call-log', { method: 'POST' });
    assert.equal(await verifyTelephonyDeviceAuth(anonReq), null);

    const badSecretReq = new Request('http://localhost/api/telephony/call-log', {
      method: 'POST',
      headers: { 'x-telephony-secret': 'wrong-secret' },
    });
    assert.equal(await verifyTelephonyDeviceAuth(badSecretReq), null);

    const goodSecretReq = new Request('http://localhost/api/telephony/call-log', {
      method: 'POST',
      headers: { 'x-telephony-secret': 'dfurn-test-device-secret-2026' },
    });
    assert.equal(await verifyTelephonyDeviceAuth(goodSecretReq), 'DEVICE');
  } finally {
    if (prevSecret === undefined) delete process.env.TELEPHONY_DEVICE_SECRET;
    else process.env.TELEPHONY_DEVICE_SECRET = prevSecret;
  }
});
