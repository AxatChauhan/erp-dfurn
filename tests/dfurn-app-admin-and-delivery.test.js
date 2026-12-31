const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

function extractCookies(response) {
  const setCookie = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean);
  const cookieMap = {};
  for (const str of setCookie) {
    const parts = str.split(';')[0].split('=');
    if (parts.length >= 2) cookieMap[parts[0].trim()] = parts.slice(1).join('=').trim();
  }
  return cookieMap;
}

function cookieHeader(cookieMap) {
  return Object.entries(cookieMap)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

describe("D'furn App Delivery/Install & Full Admin ERP Integration Suite", () => {
  let adminCookie = '';

  before(async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    }).catch(() => null);
    if (res && res.ok) {
      adminCookie = cookieHeader(extractCookies(res));
    }
  });

  test('STATIC-01: Zero em dashes across all newly built /app, /job-orders, and logistics files', () => {
    const dirsToScan = [
      path.join(ROOT, 'src', 'app', 'app'),
      path.join(ROOT, 'src', 'app', '(dashboard)', 'job-orders'),
      path.join(ROOT, 'src', 'components', 'job-orders'),
      path.join(ROOT, 'src', 'lib', 'd2c', 'delivery-rules.ts'),
      path.join(ROOT, 'src', 'lib', 'd2c', 'logistics-service.ts'),
    ];

    function scan(target) {
      if (!fs.existsSync(target)) return;
      const stat = fs.statSync(target);
      if (stat.isFile()) {
        if (target.endsWith('.ts') || target.endsWith('.tsx')) {
          const content = fs.readFileSync(target, 'utf8');
          assert.equal(content.includes('\u2014'), false, `Banned em dash in ${target}`);
        }
        return;
      }
      for (const entry of fs.readdirSync(target)) {
        scan(path.join(target, entry));
      }
    }

    dirsToScan.forEach(scan);
  });

  test('STATIC-02: Every /app ERP module page exists', () => {
    const requiredPages = [
      'src/app/app/page.tsx',
      'src/app/app/delivery/page.tsx',
      'src/app/app/enquiries/page.tsx',
      'src/app/app/quotations/page.tsx',
      'src/app/app/orders/page.tsx',
      'src/app/app/jobs/page.tsx',
      'src/app/app/clients/page.tsx',
      'src/app/app/leads/page.tsx',
      'src/app/app/inventory/page.tsx',
      'src/app/app/products/page.tsx',
      'src/app/app/hrm/page.tsx',
      'src/app/app/d2c/page.tsx',
      'src/app/app/users/page.tsx',
      'src/app/app/more/page.tsx',
      'src/app/(dashboard)/job-orders/page.tsx',
    ];
    for (const rel of requiredPages) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required page: ${rel}`);
    }
  });

  test('LIVE-01: /api/health confirms DB connectivity when server is running', async (t) => {
    if (!adminCookie) return t.skip('Live server not running');
    const res = await fetch(`${BASE_URL}/api/health`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.equal(json.db, 'connected');
  });

  test('LIVE-02: Super Admin can load every /app ERP module and desktop /job-orders & /d2c/logistics', async (t) => {
    if (!adminCookie) return t.skip('Live server not running');
    const routes = [
      '/app',
      '/app/delivery',
      '/app/enquiries',
      '/app/quotations',
      '/app/orders',
      '/app/jobs',
      '/app/clients',
      '/app/leads',
      '/app/inventory',
      '/app/products',
      '/app/hrm',
      '/app/d2c',
      '/app/users',
      '/app/more',
      '/job-orders',
      '/d2c/logistics',
      '/d2c/analytics',
      '/inventory',
      '/showcase',
      '/showcase/products',
      '/showcase/sets',
    ];
    for (const route of routes) {
      const res = await fetch(`${BASE_URL}${route}`, {
        headers: { Cookie: adminCookie },
      });
      assert.equal(res.status, 200, `Expected 200 OK for ${route}, got ${res.status}`);
    }
  });

  test('LIVE-03: Logistics API returns schedule, crew, vehicles, partners, and KPIs', async (t) => {
    if (!adminCookie) return t.skip('Live server not running');
    const res = await fetch(`${BASE_URL}/api/d2c-admin/logistics`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.ok(Array.isArray(json.schedule));
    assert.ok(Array.isArray(json.crew) && json.crew.length >= 1);
    assert.ok(Array.isArray(json.vehicles) && json.vehicles.length >= 1);
    assert.ok(Array.isArray(json.partners) && json.partners.length >= 1);
    assert.ok(json.kpis && typeof json.kpis.todayCount === 'number');
  });

  test('LIVE-04: Job Orders API lists jobs and clients for Super Admin', async (t) => {
    if (!adminCookie) return t.skip('Live server not running');
    const res = await fetch(`${BASE_URL}/api/job-orders`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.ok(Array.isArray(json.jobOrders));
  });
});
