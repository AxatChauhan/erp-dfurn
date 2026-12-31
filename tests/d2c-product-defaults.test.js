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

test('Product Defaults: resolves only genuine structural category metadata without fabricating taglines or fake specs', () => {
  const {
    resolveCategoryMetaDefaults,
    computeSellingInr,
  } = require(path.join(ROOT, 'src/lib/d2c/product-defaults.ts'));

  const sofaMeta = resolveCategoryMetaDefaults({
    categorySlug: 'sofas',
    categoryName: 'Modular Sofas',
    hsnCode: null,
    masterSpecsJson: [
      { name: 'Frame Structure', kind: 'fixed', value: '[Enter timber]' },
      { name: 'Warranty', kind: 'fixed', value: '5-Year Structural Warranty' },
    ],
  });

  assert.equal(sofaMeta.hsnCode, '9401');
  assert.ok(sofaMeta.sizeTemplates.length >= 2);
  assert.equal(sofaMeta.inheritedFixedSpecs['Frame Structure'], undefined);
  assert.equal(sofaMeta.inheritedFixedSpecs.Warranty, '5-Year Structural Warranty');
  assert.equal('tagline' in sofaMeta, false);
  assert.equal(computeSellingInr(50000, 10), 45000);
});

test('UX Mandate Compliance: zero em dashes and no swatch terminology in new product making UI', () => {
  const files = [
    'src/lib/d2c/product-defaults.ts',
    'src/components/d2c-admin/CreateProductWizardModal.tsx',
    'src/components/d2c-admin/D2cStorefrontPlacementGuide.tsx',
    'src/components/d2c-admin/ProductSpecsTab.tsx',
    'src/components/d2c-admin/ProductVariantsTab.tsx',
    'src/components/d2c-admin/ProductEditorClient.tsx',
    'src/app/app/products/MobileProductsClient.tsx',
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(content.includes('\u2014'), false, `Em dash found in ${rel}`);
    assert.equal(/swatch/i.test(content), false, `Forbidden swatch term found in ${rel}`);
  }
});
