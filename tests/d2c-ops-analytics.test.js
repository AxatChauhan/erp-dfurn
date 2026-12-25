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

test('Task 9 RED: bundle set requires 2 to 6 pieces, vehicle renewal flags <= 30d, DPDP overdue > dueAt', () => {
  const {
    validateBundleSetPieces,
    checkAssetExpiryStatus,
    isDpdpOverdue,
  } = require(path.join(ROOT, 'src/lib/d2c/ops-rules.ts'));

  assert.equal(validateBundleSetPieces([{ slug: 'a', qty: 1 }]).ok, false);
  assert.equal(
    validateBundleSetPieces([
      { slug: 'a', qty: 1 },
      { slug: 'b', qty: 1 },
    ]).ok,
    true
  );

  assert.equal(checkAssetExpiryStatus('2026-12-20', '2026-12-23'), 'expired');
  assert.equal(checkAssetExpiryStatus('2027-01-10', '2026-12-23'), 'soon');
  assert.equal(checkAssetExpiryStatus('2027-06-10', '2026-12-23'), 'ok');

  assert.equal(
    isDpdpOverdue(new Date('2026-12-20T00:00:00Z'), 'open', new Date('2026-12-23T00:00:00Z')),
    true
  );
  assert.equal(
    isDpdpOverdue(new Date('2026-12-20T00:00:00Z'), 'done', new Date('2026-12-23T00:00:00Z')),
    false
  );
});
