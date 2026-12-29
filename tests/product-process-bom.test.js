import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';

const root = process.cwd();
Module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const target = path.join(root, 'src', specifier.slice(2));
      for (const candidate of [target, `${target}.ts`, `${target}.tsx`, `${target}/index.ts`]) {
        try {
          return nextResolve(candidate, context);
        } catch {
          // continue
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const perms = await import('../src/lib/rbac/permissions.ts');

test('Task 1 RED: products.processes RBAC key and route rules exist', () => {
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN['products.processes'], true);
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.MANAGER['products.processes'], true);
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.INVENTORY['products.processes'], true);
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.SALES['products.processes'], false);

  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/products/processes'), ['products.processes']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/products/processes', 'GET'), [
    'products.catalogue',
    'products.processes',
  ]);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/products/processes', 'POST'), [
    'products.processes',
    'products.edit',
  ]);
});
