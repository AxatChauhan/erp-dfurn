const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function collectStringValues(obj, acc = []) {
  if (typeof obj === 'string') {
    acc.push(obj);
  } else if (Array.isArray(obj)) {
    for (const item of obj) collectStringValues(item, acc);
  } else if (obj && typeof obj === 'object') {
    for (const v of Object.values(obj)) collectStringValues(v, acc);
  }
  return acc;
}

test('D2C_MEDIA manifest references existing non-empty files under /showcase/d2c/', () => {
  const { D2C_MEDIA, getLifestyleFallbackForCategory } = require(
    path.join(ROOT, 'src/components/showcase/d2cMediaManifest.ts')
  );

  const allPaths = collectStringValues(D2C_MEDIA);
  assert.ok(allPaths.length >= 45, `expected >= 45 media entries, got ${allPaths.length}`);

  for (const url of allPaths) {
    assert.ok(url.startsWith('/showcase/d2c/'), `invalid media prefix: ${url}`);
    const abs = path.join(ROOT, 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(abs), `missing file on disk: ${url}`);
    const size = fs.statSync(abs).size;
    assert.ok(size > 5000, `file unexpectedly small (${size}B): ${url}`);
  }

  // Hero pairs distinct
  const heroKeys = ['living', 'bedroom', 'outdoor', 'wfh', 'foyers'];
  for (const k of heroKeys) {
    assert.ok(D2C_MEDIA.hero[k].empty !== D2C_MEDIA.hero[k].furnished, `hero ${k} must differ`);
  }

  const introBeats = Object.keys(D2C_MEDIA.intro).filter((k) => k !== 'pieces');
  assert.equal(introBeats.length, 7);
  assert.equal(D2C_MEDIA.journey.length, 6);
  assert.ok(getLifestyleFallbackForCategory('outdoor').startsWith('/showcase/d2c/'));
  assert.ok(getLifestyleFallbackForCategory('bedroom').startsWith('/showcase/d2c/'));
});
