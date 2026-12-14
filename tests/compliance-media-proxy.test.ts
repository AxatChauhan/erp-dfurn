import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProxyMediaUrl,
  parseSecureMediaRef,
  toSecureMediaUrl,
} from '../src/lib/telephony/supabase-storage';

test('Media Proxy 1: buildProxyMediaUrl formats canonical proxy path', () => {
  const url = buildProxyMediaUrl('call-recordings', '2026-12-08/call_123.m4a');
  assert.equal(url, '/api/telephony/media?bucket=call-recordings&path=2026-12-08%2Fcall_123.m4a');
});

test('Media Proxy 2: toSecureMediaUrl rewrites legacy Supabase public URLs for private buckets only', () => {
  const legacyAudio = 'https://xyz.supabase.co/storage/v1/object/public/call-recordings/2026-12-08/rec.m4a';
  assert.equal(
    toSecureMediaUrl(legacyAudio),
    '/api/telephony/media?bucket=call-recordings&path=2026-12-08%2Frec.m4a'
  );

  const legacyPhoto = 'https://xyz.supabase.co/storage/v1/object/public/site-photos/2026-12-08/photo.jpg';
  assert.equal(
    toSecureMediaUrl(legacyPhoto),
    '/api/telephony/media?bucket=site-photos&path=2026-12-08%2Fphoto.jpg'
  );

  // Public product images and app-releases must remain untouched
  const productImg = 'https://xyz.supabase.co/storage/v1/object/public/product-images/desk.png';
  assert.equal(toSecureMediaUrl(productImg), productImg);

  const alreadyProxied = '/api/telephony/media?bucket=call-recordings&path=2026-12-08%2Frec.m4a';
  assert.equal(toSecureMediaUrl(alreadyProxied), alreadyProxied);

  assert.equal(toSecureMediaUrl(null), null);
  assert.equal(toSecureMediaUrl(''), null);
});

test('Media Proxy 3: parseSecureMediaRef rejects path traversal and non-whitelisted buckets', () => {
  assert.equal(parseSecureMediaRef('https://xyz.supabase.co/storage/v1/object/public/app-releases/app.apk'), null);
  assert.equal(parseSecureMediaRef('/api/telephony/media?bucket=call-recordings&path=..%2Fsecret.txt'), null);
  assert.equal(parseSecureMediaRef('/api/telephony/media?bucket=call-recordings&path=%2Fetc%2Fpasswd'), null);
  assert.equal(parseSecureMediaRef('/api/telephony/media?bucket=other-bucket&path=2026-12-08%2Fa.m4a'), null);

  const valid = parseSecureMediaRef('/api/telephony/media?bucket=call-recordings&path=2026-12-08%2Fa.m4a');
  assert.deepEqual(valid, { bucket: 'call-recordings', storagePath: '2026-12-08/a.m4a' });
});
