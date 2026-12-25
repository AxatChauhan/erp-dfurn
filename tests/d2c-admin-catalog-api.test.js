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

test('Task 6 RED: maker-checker pricing blocks self-verification for non-SUPER_ADMIN and invalidates on edit', () => {
  const {
    buildVariantPriceEditPatch,
    validateMakerCheckerApproval,
    validateDualPersonMediaApproval,
  } = require(path.join(ROOT, 'src/lib/d2c/catalog-admin-rules.ts'));

  const editPatch = buildVariantPriceEditPatch({
    mrpPaise: 5000000,
    discountPct: 10,
    actorId: 'user-maker',
    actorName: 'Priya',
  });
  assert.equal(editPatch.sellingPaise, 4500000);
  assert.equal(editPatch.typedById, 'user-maker');
  assert.equal(editPatch.checkedById, null);
  assert.equal(editPatch.checkedMrpPaise, null);

  const selfCheck = validateMakerCheckerApproval({
    typedById: 'user-maker',
    actorId: 'user-maker',
    actorRole: 'MANAGER',
  });
  assert.equal(selfCheck.ok, false);
  assert.equal(selfCheck.status, 403);

  const peerCheck = validateMakerCheckerApproval({
    typedById: 'user-maker',
    actorId: 'user-checker',
    actorRole: 'MANAGER',
  });
  assert.equal(peerCheck.ok, true);

  const mediaSelf = validateDualPersonMediaApproval({
    uploadedById: 'user-maker',
    actorId: 'user-maker',
    actorRole: 'MANAGER',
  });
  assert.equal(mediaSelf.ok, false);
  assert.equal(mediaSelf.status, 403);

  const mediaAdminOverride = validateDualPersonMediaApproval({
    uploadedById: 'user-maker',
    actorId: 'user-maker',
    actorRole: 'SUPER_ADMIN',
  });
  assert.equal(mediaAdminOverride.ok, true);
});
