const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

function extractCookies(response) {
  const setCookie = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean);

  const cookieMap = {};
  for (const str of setCookie) {
    const parts = str.split(';')[0].split('=');
    if (parts.length >= 2) {
      cookieMap[parts[0].trim()] = parts.slice(1).join('=').trim();
    }
  }
  return cookieMap;
}

function cookieHeader(cookieMap) {
  return Object.entries(cookieMap).map(([k, v]) => `${k}=${v}`).join('; ');
}

describe("D'furn Mobile App (/app) & Desktop Promo Banner Suite", () => {
  let salesCookies = {};
  let salesCookieStr = '';
  let adminCookies = {};
  let adminCookieStr = '';

  before(async () => {
    // 1. Authenticate Sales Rep
    const salesLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'sales', password: 'sales123' }),
    });
    assert.equal(salesLogin.status, 200);
    salesCookies = extractCookies(salesLogin);
    salesCookieStr = cookieHeader(salesCookies);

    // 2. Authenticate Super Admin
    const adminLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    assert.equal(adminLogin.status, 200);
    adminCookies = extractCookies(adminLogin);
    adminCookieStr = cookieHeader(adminCookies);
  });

  test('APP-01: PWA Web App Manifest (/manifest.json) is valid and configured for /app', async () => {
    const res = await fetch(`${BASE_URL}/manifest.json`);
    assert.equal(res.status, 200);
    const manifest = await res.json();
    assert.equal(manifest.start_url, '/app');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.theme_color, '#FF7700');
    assert.equal(manifest.background_color, '#f4f3ed');
    assert.ok(manifest.name.includes("D'furn"));
  });

  test('APP-02: Service Worker (/sw.js) serves with 200 OK and registers cache', async () => {
    const res = await fetch(`${BASE_URL}/sw.js`);
    assert.equal(res.status, 200);
    const content = await res.text();
    assert.ok(content.includes('/app/enquiries'));
    assert.ok(content.includes('/app/quotations'));
  });

  test('APP-03: Route guard protects /app/enquiries against unauthenticated access', async () => {
    const res = await fetch(`${BASE_URL}/app/enquiries`, { redirect: 'manual' });
    assert.ok(res.status === 307 || res.status === 302);
    const location = res.headers.get('location') || '';
    assert.ok(location.includes('/login'));
  });

  test('APP-04: Authenticated Sales Rep loads /app & /app/leads, and sees RBAC guard on /app/enquiries', async () => {
    const homeRes = await fetch(`${BASE_URL}/app`, {
      headers: { Cookie: salesCookieStr },
    });
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(!homeHtml.includes('Mobile App Access Disabled'));

    const leadsRes = await fetch(`${BASE_URL}/app/leads`, {
      headers: { Cookie: salesCookieStr },
    });
    assert.equal(leadsRes.status, 200);
    const leadsHtml = await leadsRes.text();
    assert.ok(!leadsHtml.includes('Leads Access Required'));

    const res = await fetch(`${BASE_URL}/app/enquiries`, {
      headers: { Cookie: salesCookieStr },
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Enquiries Access Required'), 'Sales Rep without enquiries.view must see guard');
    assert.ok(!html.includes('initialEnquiries'), 'No enquiry payload should be serialized when blocked');
  });

  test('APP-05: Authenticated Sales Rep sees RBAC guard on /app/quotations without leaking records', async () => {
    const res = await fetch(`${BASE_URL}/app/quotations`, {
      headers: { Cookie: salesCookieStr },
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Quotations Access Required'), 'Sales Rep without quotations.view must see guard');
    assert.ok(!html.includes('initialQuotations'), 'No quotation payload should be serialized when blocked');
  });

  test('APP-06: Sidebar renders Mobile ERP App launcher with APK download link', async () => {
    const res = await fetch(`${BASE_URL}/clients`, {
      headers: { Cookie: adminCookieStr },
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Mobile ERP App') || html.includes('Mobile App'));
    assert.ok(html.includes('/download-app'));
  });

  test('APP-07: Owner UX Rule 2 · Zero em dashes in mobile app source code', () => {
    const mobileDir = path.join(__dirname, '..', 'src', 'app', 'app');
    function scanFiles(dir) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
          scanFiles(fullPath);
        } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
          const content = fs.readFileSync(fullPath, 'utf8');
          assert.equal(
            content.includes('\u2014'),
            false,
            `Banned em dash detected in mobile file: ${fullPath}`
          );
        }
      }
    }
    scanFiles(mobileDir);
  });

  test('APP-08: Owner UX Rule 3 - Black active state verification', () => {
    const navFile = path.join(__dirname, '..', 'src', 'app', 'app', 'components', 'MobileBottomNav.tsx');
    const content = fs.readFileSync(navFile, 'utf8');
    assert.ok(content.includes('text-black font-bold'), 'Selected tab must be black');
    assert.ok(content.includes('bg-[#EAE8DF]'), 'Selected active background must be subtle cream/gray');
  });

  test('APP-09: MobileBottomNav wires Command Center, Delivery, Enquiries, Quotes, and Modules', () => {
    const navFile = path.join(__dirname, '..', 'src', 'app', 'app', 'components', 'MobileBottomNav.tsx');
    const content = fs.readFileSync(navFile, 'utf8');
    assert.ok(content.includes("'/app'"), 'Must contain Home tab');
    assert.ok(content.includes('/app/delivery'), 'Must contain Delivery tab');
    assert.ok(content.includes('/app/enquiries'), 'Must contain Enquiries tab');
    assert.ok(content.includes('/app/quotations'), 'Must contain Quotations tab');
    assert.ok(content.includes('/app/more'), 'Must contain All Modules tab');
  });

  test('APP-10: Authenticated Super Admin can load all /app ERP modules', async () => {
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
    ];
    for (const r of routes) {
      const res = await fetch(`${BASE_URL}${r}`, {
        headers: { Cookie: adminCookieStr },
      });
      assert.equal(res.status, 200, `Expected 200 for ${r}, got ${res.status}`);
    }
  });

  test('APP-11: Enquiry PDF Generator module exports generateEnquiryPDF', () => {
    const genFile = path.join(__dirname, '..', 'src', 'lib', 'enquiries', 'enquiryPdfGenerator.ts');
    assert.ok(fs.existsSync(genFile), 'enquiryPdfGenerator.ts must exist');
    const content = fs.readFileSync(genFile, 'utf8');
    assert.ok(content.includes('export async function generateEnquiryPDF'), 'Must export generateEnquiryPDF');
    assert.ok(!content.includes('\u2014'), 'Must have zero em dashes');
  });

  test('APP-12: Mobile cards provide 1-click PDF export buttons', () => {
    const enqCardFile = path.join(__dirname, '..', 'src', 'app', 'app', 'enquiries', 'components', 'MobileEnquiryCard.tsx');
    const enqCardContent = fs.readFileSync(enqCardFile, 'utf8');
    assert.ok(enqCardContent.includes('generateEnquiryPDF'), 'Enquiry card must wire generateEnquiryPDF');
    assert.ok(enqCardContent.includes('Download Enquiry PDF') || enqCardContent.includes('PDF'), 'Enquiry card must have PDF CTA');

    const quoteCardFile = path.join(__dirname, '..', 'src', 'app', 'app', 'quotations', 'components', 'MobileQuotationCard.tsx');
    const quoteCardContent = fs.readFileSync(quoteCardFile, 'utf8');
    assert.ok(quoteCardContent.includes('generateQuotationPDF'), 'Quotation card must wire generateQuotationPDF');
  });

  test('APP-13: MobileTopBar strictly isolates mobile app experience (no desktop switch button)', () => {
    const topBarFile = path.join(__dirname, '..', 'src', 'app', 'app', 'components', 'MobileTopBar.tsx');
    const content = fs.readFileSync(topBarFile, 'utf8');
    assert.ok(!content.includes('/clients'), 'Must not link back to desktop /clients');
    assert.ok(!content.includes('Desktop'), 'Must not have desktop switch button');
  });

  test('APP-14: Static RBAC checks across all /app/**/page.tsx routes', () => {
    const appDir = path.join(__dirname, '..', 'src', 'app', 'app');
    const pageFiles = [];
    function collectPages(dir) {
      for (const entry of fs.readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (fs.statSync(full).isDirectory()) collectPages(full);
        else if (entry === 'page.tsx') pageFiles.push(full);
      }
    }
    collectPages(appDir);
    assert.ok(pageFiles.length >= 14, `Expected at least 14 /app pages, found ${pageFiles.length}`);

    for (const file of pageFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(
        content.includes('requireMobileAppPageAccess'),
        `${file} must use requireMobileAppPageAccess`
      );
      assert.ok(
        !content.includes("requirePagePermission('mobileApp.view')"),
        `${file} must not use requirePagePermission('mobileApp.view')`
      );
    }

    const enquiriesPage = fs.readFileSync(path.join(appDir, 'enquiries', 'page.tsx'), 'utf8');
    assert.ok(enquiriesPage.includes("'enquiries.view'"), "enquiries/page.tsx must check 'enquiries.view'");
    assert.ok(enquiriesPage.includes('Enquiries Access Required'), 'enquiries/page.tsx must render guard card');

    const quotationsPage = fs.readFileSync(path.join(appDir, 'quotations', 'page.tsx'), 'utf8');
    assert.ok(quotationsPage.includes("'quotations.view'"), "quotations/page.tsx must check 'quotations.view'");
    assert.ok(quotationsPage.includes('Quotations Access Required'), 'quotations/page.tsx must render guard card');
  });
});
