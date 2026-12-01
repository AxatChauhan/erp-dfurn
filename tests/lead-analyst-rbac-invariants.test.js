const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BASE_URL = 'http://localhost:3000';

test('RBAC Invariant 1: Lead Analyst Authentication & Role Verification', async () => {
  // 1. Authenticate lead_analyst_1
  const res1 = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'lead_analyst_1',
      password: 'Password@123',
    }),
  });

  assert.strictEqual(res1.status, 200, 'Login for lead_analyst_1 must return 200 OK');
  const data1 = await res1.json();
  assert.strictEqual(data1.success, true);
  assert.strictEqual(data1.role, 'LEAD_ANALYST_TEST_1');
  assert.ok(data1.token, 'Must return signed auth_token');

  // 2. Authenticate lead_analyst_2
  const res2 = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'lead_analyst_2',
      password: 'Password@123',
    }),
  });

  assert.strictEqual(res2.status, 200, 'Login for lead_analyst_2 must return 200 OK');
  const data2 = await res2.json();
  assert.strictEqual(data2.success, true);
  assert.strictEqual(data2.role, 'LEAD_ANALYST_TEST_2');
  assert.ok(data2.token, 'Must return signed auth_token');
});

test('RBAC Invariant 2: API Guards Block Lead Analyst with 403 Forbidden', async () => {
  // Obtain token for lead_analyst_1
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'lead_analyst_1', password: 'Password@123' }),
  });
  const { token } = await loginRes.json();
  const headers = { Cookie: `auth_token=${token}` };

  // Block /api/clients
  const clientsRes = await fetch(`${BASE_URL}/api/clients`, { headers });
  assert.strictEqual(clientsRes.status, 403, 'Lead Analyst must receive 403 on /api/clients');
  const clientsJson = await clientsRes.json();
  assert.ok(clientsJson.error.includes('Lead Analyst'), 'Error message must specify Lead Analyst role restriction');

  // Block /api/hrm/employees
  const hrmRes = await fetch(`${BASE_URL}/api/hrm/employees`, { headers });
  assert.strictEqual(hrmRes.status, 403, 'Lead Analyst must receive 403 on /api/hrm');

  // Block /api/users
  const usersRes = await fetch(`${BASE_URL}/api/users`, { headers });
  assert.strictEqual(usersRes.status, 403, 'Lead Analyst must receive 403 on /api/users');
});

test('RBAC Invariant 3: Page Route Guards Redirect Lead Analyst to /leads', async () => {
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'lead_analyst_1', password: 'Password@123' }),
  });
  const { token } = await loginRes.json();
  const headers = { Cookie: `auth_token=${token}` };

  // 1. Trying to access /clients must redirect to /leads
  const clientsPageRes = await fetch(`${BASE_URL}/clients`, {
    headers,
    redirect: 'manual',
  });
  assert.strictEqual(clientsPageRes.status, 307, 'Must issue 307 redirect away from /clients');
  const clientsLocation = clientsPageRes.headers.get('location') || '';
  assert.ok(clientsLocation.endsWith('/lead-engine') || clientsLocation.endsWith('/leads'), `Redirect location must be /lead-engine or /leads, got: ${clientsLocation}`);

  // 2. Trying to access /dashboard must redirect to /lead-engine or /leads
  const dashboardPageRes = await fetch(`${BASE_URL}/dashboard`, {
    headers,
    redirect: 'manual',
  });
  assert.strictEqual(dashboardPageRes.status, 307, 'Must issue 307 redirect away from /dashboard');
  const dashboardLocation = dashboardPageRes.headers.get('location') || '';
  assert.ok(dashboardLocation.endsWith('/lead-engine') || dashboardLocation.endsWith('/leads'), `Redirect location must be /lead-engine or /leads, got: ${dashboardLocation}`);

  // 3. Trying to access /hrm must redirect to /lead-engine or /leads
  const hrmPageRes = await fetch(`${BASE_URL}/hrm`, {
    headers,
    redirect: 'manual',
  });
  assert.strictEqual(hrmPageRes.status, 307, 'Must issue 307 redirect away from /hrm');
  const hrmLocation = hrmPageRes.headers.get('location') || '';
  assert.ok(hrmLocation.endsWith('/lead-engine') || hrmLocation.endsWith('/leads'), `Redirect location must be /lead-engine or /leads, got: ${hrmLocation}`);

  // 4. Accessing /lead-engine directly must return 200 OK
  const leadEnginePageRes = await fetch(`${BASE_URL}/lead-engine`, {
    headers,
    redirect: 'manual',
  });
  assert.strictEqual(leadEnginePageRes.status, 200, 'Accessing /lead-engine directly must return 200 OK');
});

test('RBAC Invariant 4: Super Admin Retains Full System Access', async () => {
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const { token } = await loginRes.json();
  const headers = { Cookie: `auth_token=${token}` };

  // Admin accesses /api/users
  const usersRes = await fetch(`${BASE_URL}/api/users`, { headers });
  assert.strictEqual(usersRes.status, 200, 'Admin must have full access to /api/users');
  const usersList = await usersRes.json();
  assert.ok(Array.isArray(usersList));

  const hasLeadAnalyst1 = usersList.some(u => u.username === 'lead_analyst_1');
  const hasLeadAnalyst2 = usersList.some(u => u.username === 'lead_analyst_2');
  assert.ok(hasLeadAnalyst1, 'lead_analyst_1 must appear in users list');
  assert.ok(hasLeadAnalyst2, 'lead_analyst_2 must appear in users list');

  // Admin accesses /leads
  const leadsRes = await fetch(`${BASE_URL}/leads`, { headers });
  assert.strictEqual(leadsRes.status, 200, 'Admin must have access to new /leads page');
});

test('RBAC Invariant 5: Zero Em Dash Compliance Across All Modified Files', () => {
  const rootDir = path.resolve(__dirname, '..');
  const filesToCheck = [
    'src/middleware.ts',
    'src/lib/session.ts',
    'src/app/api/auth/login/route.ts',
    'src/app/(auth)/login/page.tsx',
    'src/app/(dashboard)/Sidebar.tsx',
    'src/app/(dashboard)/TopHeader.tsx',
    'src/app/(dashboard)/users/page.tsx',
    'src/app/(dashboard)/leads/page.tsx',
  ];

  const violations = [];
  const EM_DASH_REGEX = /[\u2014\u2015]|—/g;

  for (const relPath of filesToCheck) {
    const fullPath = path.join(rootDir, relPath);
    if (!fs.existsSync(fullPath)) {
      violations.push({ file: relPath, error: 'File does not exist' });
      continue;
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    const matches = content.match(EM_DASH_REGEX);
    if (matches && matches.length > 0) {
      violations.push({ file: relPath, count: matches.length });
    }
  }

  assert.strictEqual(violations.length, 0, `Em dash violations detected: ${JSON.stringify(violations)}`);
});
