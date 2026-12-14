import assert from 'node:assert/strict';
import test from 'node:test';
import crypto from 'node:crypto';
import { buildFcmJwtAssertion, isFcmConfigured } from '../src/lib/telephony/fcm';

test('FCM 1: isFcmConfigured returns false when env vars missing and true when present', () => {
  assert.equal(isFcmConfigured({ projectId: '', clientEmail: '', privateKey: '' }), false);
  assert.equal(
    isFcmConfigured({
      projectId: 'dfurn-app',
      clientEmail: 'bot@dfurn-app.iam.gserviceaccount.com',
      privateKey: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n',
    }),
    true
  );
});

test('FCM 2: buildFcmJwtAssertion signs valid RS256 JWT with Firebase messaging scope', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const jwt = buildFcmJwtAssertion({
    clientEmail: 'bot@dfurn-app.iam.gserviceaccount.com',
    privateKey,
    nowSeconds: 1700000000,
  });

  const parts = jwt.split('.');
  assert.equal(parts.length, 3);
  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
  const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  assert.equal(header.alg, 'RS256');
  assert.equal(claims.iss, 'bot@dfurn-app.iam.gserviceaccount.com');
  assert.equal(claims.scope, 'https://www.googleapis.com/auth/firebase.messaging');
  assert.equal(claims.aud, 'https://oauth2.googleapis.com/token');
  assert.equal(claims.exp, 1700003600);

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  assert.equal(verifier.verify(publicKey, Buffer.from(parts[2], 'base64url')), true);
});
