const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('middleware allows /showcase publicly without weakening /api guards', () => {
  const mw = fs.readFileSync(path.join(ROOT, 'src/middleware.ts'), 'utf8');
  assert.match(mw, /pathname\.startsWith\(['"]\/showcase['"]\)/);
  assert.match(mw, /if\s*\(pathname\.startsWith\(['"]\/api\/['"]\)\)/);
});

test('all showcase image assets exist in public/showcase', () => {
  const required = [
    'hero-showcase.jpg',
    'rigidity-macro.jpg',
    'shop-look-outdoor.jpg',
    'shop-look-living.jpg',
    'prod-olive-sofa.png',
    'prod-terracotta-daybed.png',
    'prod-woven-chair.png',
    'prod-round-table.png',
  ];
  for (const file of required) {
    assert.equal(fs.existsSync(path.join(ROOT, 'public/showcase', file)), true, `Missing ${file}`);
  }
});
