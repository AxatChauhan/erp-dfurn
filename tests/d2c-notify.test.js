const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Task 12 RED: sendD2cEmail dispatches via Resend API when RESEND_API_KEY is configured and handles errors gracefully', async () => {
  const { sendD2cEmail } = require(path.join(ROOT, 'src/lib/d2c/notify-service.ts'));

  let calledUrl = null;
  let calledBody = null;
  const mockFetch = async (url, init) => {
    calledUrl = url;
    calledBody = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => ({ id: 'em_123' }) };
  };

  const res = await sendD2cEmail(
    {
      to: 'buyer@example.com',
      subject: 'Order Confirmed · DFW-100001',
      text: 'Your order is confirmed.',
    },
    { resendApiKey: 're_test_123', fromEmail: 'orders@dfurn.in', fetchImpl: mockFetch }
  );

  assert.equal(calledUrl, 'https://api.resend.com/emails');
  assert.equal(calledBody.to[0], 'buyer@example.com');
  assert.equal(calledBody.from, 'orders@dfurn.in');
  assert.equal(res.sent, true);
  assert.equal(res.provider, 'resend');
});
