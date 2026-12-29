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

test('redisSet sends single-serialized JSON payload and cacheInvalidatePrefixes uses cursor SCAN', async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevFetch = globalThis.fetch;

  const store = new Map();
  const seenUrls = [];
  process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';

  globalThis.fetch = async (url, init) => {
    const u = String(url);
    seenUrls.push(u);
    if (u.includes('/set/')) {
      const key = decodeURIComponent(u.split('/set/')[1].split('?')[0]);
      store.set(key, String(init.body));
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (u.includes('/get/')) {
      const key = decodeURIComponent(u.split('/get/')[1]);
      return new Response(JSON.stringify({ result: store.get(key) ?? null }), { status: 200 });
    }
    if (u.includes('/scan/')) {
      const keys = Array.from(store.keys()).filter((k) => k.startsWith('d2c:scan:'));
      return new Response(JSON.stringify({ result: ['0', keys] }), { status: 200 });
    }
    if (u.includes('/del/')) {
      return new Response(JSON.stringify({ result: 1 }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  try {
    const { cacheGetOrSet, cacheInvalidatePrefixes } = require(
      path.join(ROOT, 'src/lib/d2c/cache.ts')
    );
    await cacheGetOrSet('d2c:scan:item', 60, async () => ({ nested: [1, 2], ok: true }));
    // Give non-blocking void redisSet microtask a tick to finish
    await new Promise((r) => setTimeout(r, 25));

    // Must be single-serialized JSON object, NOT a double-quoted JSON string
    const rawStored = store.get('d2c:scan:item');
    assert.equal(rawStored, '{"nested":[1,2],"ok":true}');
    const parsedBack = JSON.parse(rawStored);
    assert.equal(parsedBack.ok, true);
    assert.deepEqual(parsedBack.nested, [1, 2]);

    await cacheInvalidatePrefixes(['d2c:scan:']);
    assert.equal(seenUrls.some((u) => u.includes('/scan/0?match=')), true);
    assert.equal(seenUrls.some((u) => u.includes('/keys/')), false);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
  }
});
