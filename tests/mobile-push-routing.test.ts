import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  mapHrefToMobileRoute,
  sendPushToTokens,
  sendPushToUsers,
  sendPushToRoles,
} from '../src/lib/telephony/fcm';

describe('mapHrefToMobileRoute', () => {
  it('maps every ERP and D2C href prefix to its /app deep-link route', () => {
    const cases: Array<[string, string]> = [
      ['/d2c/logistics', '/app/delivery'],
      ['/d2c/logistics?orderId=DFW-100001', '/app/delivery'],
      ['/d2c/orders', '/app/orders'],
      ['/d2c/orders/DFW-100001', '/app/orders'],
      ['/d2c', '/app/d2c'],
      ['/d2c/products', '/app/d2c'],
      ['/inventory', '/app/inventory'],
      ['/inventory/materials', '/app/inventory'],
      ['/enquiries', '/app/enquiries'],
      ['/enquiries/enq-123', '/app/enquiries'],
      ['/quotations', '/app/quotations'],
      ['/quotations/q-456', '/app/quotations'],
      ['/job-orders', '/app/jobs'],
      ['/job-orders/jo-789', '/app/jobs'],
      ['/lead-engine', '/app/leads'],
      ['/lead-engine/batches', '/app/leads'],
      ['/leads', '/app/leads'],
      ['/leads/lead-1', '/app/leads'],
      ['/clients', '/app/clients'],
      ['/clients/c-1', '/app/clients'],
      ['/hrm', '/app/hrm'],
      ['/hrm/employees', '/app/hrm'],
      ['/products', '/app/products'],
      ['/products/variants', '/app/products'],
      ['/users', '/app/users'],
      ['/users/u-1', '/app/users'],
    ];

    for (const [href, expected] of cases) {
      assert.equal(
        mapHrefToMobileRoute(href),
        expected,
        `expected ${href} to map to ${expected}`
      );
    }
  });

  it('prefers explicit data.route starting with /app and trims whitespace', () => {
    assert.equal(
      mapHrefToMobileRoute('/d2c/orders/DFW-100001', { route: '  /app/inventory  ' }),
      '/app/inventory'
    );
    assert.equal(
      mapHrefToMobileRoute('/unknown', { route: '/app/delivery' }),
      '/app/delivery'
    );
    // Non-/app data.route should fall through to href / fallbacks
    assert.equal(
      mapHrefToMobileRoute('/quotations/q-1', { route: '/dashboard' }),
      '/app/quotations'
    );
    assert.equal(
      mapHrefToMobileRoute('/d2c/orders/DFW-100001'),
      '/app/orders'
    );
  });

  it('falls back to leadId, then orderId, then /app', () => {
    assert.equal(mapHrefToMobileRoute(null, { leadId: 'lead-42' }), '/app/leads');
    assert.equal(
      mapHrefToMobileRoute(undefined, { leadId: 'lead-42', orderId: 'DFW-1' }),
      '/app/leads'
    );
    assert.equal(mapHrefToMobileRoute('', { orderId: 'DFW-100001' }), '/app/orders');
    assert.equal(mapHrefToMobileRoute('/unknown/page', {}), '/app');
    assert.equal(mapHrefToMobileRoute(null, undefined), '/app');
    assert.equal(mapHrefToMobileRoute(), '/app');
  });

  it('preserves an already-mobile /app href when data.route is omitted and rejects unsafe routes', () => {
    assert.equal(mapHrefToMobileRoute('/app/quotations'), '/app/quotations');
    assert.equal(mapHrefToMobileRoute('  /app/delivery  '), '/app/delivery');
    assert.equal(mapHrefToMobileRoute('/app-evil'), '/app');
    assert.equal(mapHrefToMobileRoute('/unknown', { route: '/app/../login' }), '/app');
    assert.equal(mapHrefToMobileRoute('/unknown', { route: '/app//evil.com' }), '/app');
  });

  it('short-circuits empty user and role arrays without sending', async () => {
    assert.deepEqual(
      await sendPushToUsers([], { title: 'Test', body: 'Empty users' }),
      { sent: 0, failed: 0 }
    );
    assert.deepEqual(
      await sendPushToRoles([], { title: 'Test', body: 'Empty roles' }),
      { sent: 0, failed: 0 }
    );
  });

  it('normalizes data.route automatically in sendPushToTokens outgoing FCM payload', async () => {
    const { privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;
    const prevFetch = globalThis.fetch;

    process.env.FIREBASE_PROJECT_ID = 'dfurn-test-project';
    process.env.FIREBASE_CLIENT_EMAIL = 'test@dfurn-test-project.iam.gserviceaccount.com';
    process.env.FIREBASE_PRIVATE_KEY = privateKey;

    const captured: { body: { message?: { data?: Record<string, string> } } | null } = {
      body: null,
    };
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'mock-access-token', expires_in: 3600 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('fcm.googleapis.com')) {
        captured.body = JSON.parse(String(init?.body || '{}'));
        return new Response(JSON.stringify({ name: 'projects/dfurn-test-project/messages/1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    try {
      const res = await sendPushToTokens(['tok-1'], {
        title: 'New D2C Order',
        body: 'Order DFW-100001 arrived',
        data: {
          type: 'D2C_ORDER_ARRIVED',
          href: '/d2c/orders/DFW-100001',
          orderId: 'DFW-100001',
        },
      });
      assert.deepEqual(res, { sent: 1, failed: 0 });
      assert.equal(captured.body?.message?.data?.route, '/app/orders');
      assert.equal(captured.body?.message?.data?.orderId, 'DFW-100001');
      assert.equal(captured.body?.message?.data?.href, '/d2c/orders/DFW-100001');

      // Non-/app data.route must not shadow a valid data.href
      const resShadow = await sendPushToTokens(['tok-1'], {
        title: 'Quotation Update',
        body: 'Quote updated',
        data: {
          type: 'QUOTATION_VERIFIED',
          route: '/dashboard',
          href: '/quotations/q-123',
        },
      });
      assert.deepEqual(resShadow, { sent: 1, failed: 0 });
      assert.equal(captured.body?.message?.data?.route, '/app/quotations');
    } finally {
      globalThis.fetch = prevFetch;
      if (prevProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
      else process.env.FIREBASE_PROJECT_ID = prevProjectId;
      if (prevClientEmail === undefined) delete process.env.FIREBASE_CLIENT_EMAIL;
      else process.env.FIREBASE_CLIENT_EMAIL = prevClientEmail;
      if (prevPrivateKey === undefined) delete process.env.FIREBASE_PRIVATE_KEY;
      else process.env.FIREBASE_PRIVATE_KEY = prevPrivateKey;
    }
  });
});
