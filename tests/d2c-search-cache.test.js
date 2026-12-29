const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('cacheGetOrSet caches loader results in memory fallback and invalidates by prefix', async () => {
  const { cacheGetOrSet, cacheInvalidatePrefixes } = require(
    path.join(ROOT, 'src/lib/d2c/cache.ts')
  );
  let calls = 0;
  const loader = async () => {
    calls += 1;
    return { ok: true, count: calls };
  };
  const first = await cacheGetOrSet('d2c:test:1', 60, loader);
  const second = await cacheGetOrSet('d2c:test:1', 60, loader);
  assert.equal(calls, 1);
  assert.deepEqual(first, second);

  await cacheInvalidatePrefixes(['d2c:test:']);
  const third = await cacheGetOrSet('d2c:test:1', 60, loader);
  assert.equal(calls, 2);
  assert.equal(third.count, 2);
});

test('paginateSearchItems slices items cleanly and computes hasMore/totalPages', () => {
  const { paginateSearchItems } = require(
    path.join(ROOT, 'src/lib/d2c/search-service.ts')
  );
  const items = Array.from({ length: 15 }, (_, i) => ({ id: `p-${i}` }));
  const p1 = paginateSearchItems(items, 1, 6);
  assert.equal(p1.items.length, 6);
  assert.equal(p1.total, 15);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.hasMore, true);

  const p3 = paginateSearchItems(items, 3, 6);
  assert.equal(p3.items.length, 3);
  assert.equal(p3.hasMore, false);
});
