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
          const base = path.resolve(ROOT, 'src', specifier.slice(2));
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

test('Task 5 RED: storage sanitizes unsafe filenames and builds clean object paths', () => {
  const { buildD2cStoragePath, isAllowedD2cMime } = require(path.join(
    ROOT,
    'src/lib/d2c/storage.ts'
  ));

  const clean = buildD2cStoragePath('products/kumo-sofa', '../../3s novel 07.PNG');
  assert.ok(!clean.includes('..'));
  assert.ok(!clean.includes(' '));
  assert.ok(clean.startsWith('products/kumo-sofa/'));
  assert.ok(clean.endsWith('.png'));

  assert.equal(isAllowedD2cMime('image/webp'), true);
  assert.equal(isAllowedD2cMime('application/x-msdownload'), false);
});

test('Task 5 RED: audit payload strips em dashes and validates area names', () => {
  const { formatAuditPayload } = require(path.join(ROOT, 'src/lib/d2c/audit.ts'));

  const entry = formatAuditPayload({
    actorUserId: 'u1',
    actorName: 'Admin',
    area: 'Products',
    action: 'Updated variant — Kumo sofa',
    entity: 'product',
    entityId: 'kumo-sofa',
    before: { price: 42900 },
    after: { price: 44900 },
  });

  assert.equal(entry.action.includes('\u2014'), false);
  assert.equal(entry.area, 'Products');
});

test('Task 6 RED: validateMediaUpload checks magic bytes and size limit, and assertPersistentStorageConfigured guards production', () => {
  const {
    validateMediaUpload,
    assertPersistentStorageConfigured,
  } = require(path.join(ROOT, 'src/lib/d2c/image-pipeline.ts'));

  // Valid minimal WebP RIFF header
  const validWebp = Buffer.from('524946462400000057454250', 'hex');
  assert.equal(validateMediaUpload(validWebp, 'image/webp', 'sofa.webp').ok, true);

  // Fake PNG bytes pretending to be image/png
  const fakePng = Buffer.from('not a real png image');
  const bad = validateMediaUpload(fakePng, 'image/png', 'fake.png');
  assert.equal(bad.ok, false);

  // Production guard without Supabase env vars
  assert.equal(
    assertPersistentStorageConfigured({ NODE_ENV: 'production' }).ok,
    false
  );
  assert.equal(
    assertPersistentStorageConfigured({
      NODE_ENV: 'production',
      NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
    }).ok,
    true
  );
});
