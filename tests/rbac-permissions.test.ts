import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSIONS,
  buildEffectivePermissionMap,
  getFirstAllowedRoute,
  normalizeRolePermissionInput,
  hasPermission,
} from '../src/lib/rbac/permissions';

test('RBAC 1: SALES default scope is strictly limited to View Leads and Mobile App access', () => {
  const salesPerms = buildEffectivePermissionMap('SALES', null, null);
  const expectedTrue = new Set(['leads.view', 'mobileApp.view']);

  for (const key of ALL_PERMISSION_KEYS) {
    assert.equal(
      salesPerms[key],
      expectedTrue.has(key),
      `Expected SALES permission ${key} to be ${expectedTrue.has(key)}`
    );
  }

  assert.equal(hasPermission(salesPerms, 'leads.edit'), false);
  assert.equal(hasPermission(salesPerms, 'leads.todayActivity'), false);
  assert.equal(hasPermission(salesPerms, 'leads.convert'), false);
  assert.equal(hasPermission(salesPerms, 'leads.teamActivity'), false);
  assert.equal(hasPermission(salesPerms, 'clients.view'), false);
  assert.equal(hasPermission(salesPerms, 'enquiries.view'), false);
  assert.equal(hasPermission(salesPerms, 'quotations.view'), false);
  assert.equal(hasPermission(salesPerms, 'dashboard.view'), false);
  assert.equal(hasPermission(salesPerms, 'mobileApp.view'), true);
  assert.equal(getFirstAllowedRoute(salesPerms), '/lead-engine');

  for (const role of ['INVENTORY', 'FINANCE', 'LEAD_ANALYST'] as const) {
    const rolePerms = buildEffectivePermissionMap(role, null, null);
    assert.equal(
      hasPermission(rolePerms, 'mobileApp.view'),
      true,
      `Expected ${role} default mobileApp.view to be true`
    );
  }
});

test('RBAC 2: Role baselines and per-user overrides grant/revoke granular permissions properly', () => {
  const customBaseline = normalizeRolePermissionInput(
    {
      ...DEFAULT_ROLE_PERMISSIONS.SALES,
      'clients.view': true,
      'users.manage': true, // Should be forced false for non-SUPER_ADMIN role
    },
    'SALES'
  );
  assert.equal(customBaseline['clients.view'], true);
  assert.equal(customBaseline['users.manage'], false);

  const userEffective = buildEffectivePermissionMap('SALES', customBaseline, {
    overrides: {
      'enquiries.view': true,
      'leads.convert': false,
    },
  });

  assert.equal(userEffective['clients.view'], true);
  assert.equal(userEffective['enquiries.view'], true);
  assert.equal(userEffective['leads.convert'], false);
  assert.equal(userEffective['quotations.view'], false);

  const clientsOnlyEffective = buildEffectivePermissionMap('SALES', {
    ...DEFAULT_ROLE_PERMISSIONS.SALES,
    'leads.view': false,
    'clients.view': true,
  });
  assert.equal(getFirstAllowedRoute(clientsOnlyEffective), '/clients');
});

test('RBAC 3: SUPER_ADMIN always keeps all permissions unlocked and new UI files contain zero em dashes', () => {
  const superAdmin = buildEffectivePermissionMap(
    'SUPER_ADMIN',
    { 'leads.view': false, 'users.manage': false },
    { overrides: { 'clients.view': false } }
  );
  for (const key of ALL_PERMISSION_KEYS) {
    assert.equal(superAdmin[key], true, `SUPER_ADMIN must keep ${key} = true`);
  }

  const filesToCheck = [
    'src/app/(dashboard)/users/PermissionsManager.tsx',
    'src/app/(dashboard)/lead-engine/components/SalesTodayActivityModal.tsx',
    'src/lib/rbac/permissions.ts',
  ];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(content.includes('\u2014'), false, `${rel} must contain zero em dashes`);
  }
});
