const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Task 2 RED: RBAC exposes all 11 d2c.* permissions with safe defaults', () => {
  const perms = require(path.join(ROOT, 'src/lib/rbac/permissions.ts'));

  const expectedD2cKeys = [
    'd2c.view',
    'd2c.catalog',
    'd2c.pricingApprove',
    'd2c.orders',
    'd2c.refunds',
    'd2c.inventory',
    'd2c.coupons',
    'd2c.sets',
    'd2c.promotions',
    'd2c.logistics',
    'd2c.support',
    'd2c.cms',
    'd2c.audit',
  ];

  for (const key of expectedD2cKeys) {
    assert.ok(
      perms.ALL_PERMISSION_KEYS.includes(key),
      `Missing RBAC permission key: ${key}`
    );
  }

  const sales = perms.buildEffectivePermissionMap('SALES', null, null);
  for (const key of expectedD2cKeys) {
    assert.equal(sales[key], false, `SALES should default ${key} to false`);
  }

  const admin = perms.buildEffectivePermissionMap('SUPER_ADMIN', null, null);
  for (const key of expectedD2cKeys) {
    assert.equal(admin[key], true, `SUPER_ADMIN must keep ${key} true`);
  }

  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/d2c'), ['d2c.view']);
  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/d2c/products/kumo-sofa'), ['d2c.view', 'd2c.catalog']);
  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/d2c/coupons'), ['d2c.view', 'd2c.coupons', 'd2c.promotions']);
  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/d2c/sets'), ['d2c.view', 'd2c.sets', 'd2c.promotions']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/d2c-admin/orders/DFW-100001/refund', 'POST'), ['d2c.refunds']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/d2c-admin/coupons', 'POST'), ['d2c.coupons', 'd2c.promotions']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/d2c-admin/sets', 'POST'), ['d2c.sets', 'd2c.promotions']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/d2c-admin/cms', 'PUT'), ['d2c.cms']);
});

test('Task 2 RED: middleware allows public storefront APIs, webhooks, cron, and SEO while protecting /api/d2c-admin', () => {
  const mw = fs.readFileSync(path.join(ROOT, 'src/middleware.ts'), 'utf8');
  assert.ok(mw.includes('/api/showcase'), 'middleware must allow public /api/showcase routes');
  assert.ok(mw.includes('/api/webhooks/razorpay'), 'middleware must allow Razorpay webhook');
  assert.ok(mw.includes('/api/cron/d2c-expire-unpaid'), 'middleware must allow cron endpoint');
  assert.ok(mw.includes('/sitemap.xml'), 'middleware must allow /sitemap.xml');
  assert.ok(mw.includes('/robots.txt'), 'middleware must allow /robots.txt');
});

test('Task 1 RED: RBAC exposes main inventory and d2c.analytics permissions and route mappings', () => {
  const perms = require(path.join(ROOT, 'src/lib/rbac/permissions.ts'));

  for (const key of ['inventory.view', 'inventory.edit', 'inventory.procure', 'd2c.analytics']) {
    assert.ok(perms.ALL_PERMISSION_KEYS.includes(key), `Missing RBAC permission key: ${key}`);
  }

  const invAdmin = perms.buildEffectivePermissionMap('INVENTORY', null, null);
  assert.equal(invAdmin['inventory.view'], true);
  assert.equal(invAdmin['inventory.edit'], true);

  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/inventory'), ['inventory.view']);
  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/d2c/analytics'), ['d2c.view', 'd2c.analytics']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/inventory/raw-materials', 'GET'), ['inventory.view']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/inventory/raw-materials', 'POST'), ['inventory.edit']);
});
