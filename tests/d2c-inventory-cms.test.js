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

test('Task 7 RED: computeFifoStockMetrics calculates net stock, free stock, and FIFO age bands', () => {
  const { computeFifoStockMetrics } = require(path.join(
    ROOT,
    'src/lib/d2c/inventory-service.ts'
  ));

  const now = new Date('2026-12-23T12:00:00Z');
  const entries = [
    { qty: 3, unitCostPaise: 2000000, createdAt: new Date('2026-09-01T10:00:00Z') }, // ~113 days ago (stale > 60)
    { qty: 2, unitCostPaise: 2200000, createdAt: new Date('2026-11-10T10:00:00Z') }, // 43 days ago (old 30..60)
    { qty: -2, unitCostPaise: 0, createdAt: new Date('2026-11-15T10:00:00Z') }, // FIFO consumes 2 from oldest batch
    { qty: 2, unitCostPaise: 2300000, createdAt: new Date('2026-12-15T10:00:00Z') }, // 8 days ago (fresh < 30)
  ];

  const m = computeFifoStockMetrics(entries, 1, now); // 1 setAside for assigned order
  assert.equal(m.inStock, 5);
  assert.equal(m.setAside, 1);
  assert.equal(m.free, 4);
  // Remaining layers: 1 stale (113d) + 2 old (43d) + 2 fresh (8d)
  assert.equal(m.oldestDays, 113);
  assert.equal(m.ageBand, 'stale');
  assert.equal(m.costPaise, 2000000 * 1 + 2200000 * 2 + 2300000 * 2);
});
