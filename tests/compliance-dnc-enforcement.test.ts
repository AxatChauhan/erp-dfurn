import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPhoneForSuppression,
  isForeignPersonalPhone,
  redactSensitiveTranscriptText,
  normalizeCompanySuppressionKey,
} from '../src/lib/lead-engine/compliance';
import { resolveDispositionLeadUpdate } from '../src/lib/telephony/disposition-mapper';

test('Compliance 1: hashPhoneForSuppression produces deterministic SHA-256 over canonical 10 digits', () => {
  const h1 = hashPhoneForSuppression('+91 98250 12345');
  const h2 = hashPhoneForSuppression('9825012345');
  const h3 = hashPhoneForSuppression('098250-12345');
  assert.ok(h1 && h1.length === 64);
  assert.equal(h1, h2);
  assert.equal(h2, h3);
  assert.equal(hashPhoneForSuppression('12345'), null);
  assert.equal(hashPhoneForSuppression(''), null);
});

test('Compliance 2: isForeignPersonalPhone identifies non-Indian international numbers', () => {
  assert.equal(isForeignPersonalPhone('+44 7700 900077'), true);
  assert.equal(isForeignPersonalPhone('+1 415 555 2671'), true);
  assert.equal(isForeignPersonalPhone('+91 98250 12345'), false);
  assert.equal(isForeignPersonalPhone('079 26561234'), false);
  assert.equal(isForeignPersonalPhone('9825012345'), false);
  assert.equal(isForeignPersonalPhone(null), false);
});

test('Compliance 3: redactSensitiveTranscriptText masks PAN, Aadhaar, and card numbers without harming phone numbers', () => {
  const raw = 'Customer shared PAN ABCDE1234F and Aadhaar 1234 5678 9012, card 4111 2222 3333 4444. Call back on +91 98250 12345.';
  const redacted = redactSensitiveTranscriptText(raw);
  assert.ok(!redacted.includes('ABCDE1234F'));
  assert.ok(!redacted.includes('1234 5678 9012'));
  assert.ok(!redacted.includes('4111 2222 3333 4444'));
  assert.ok(redacted.includes('+91 98250 12345'));
});

test('Compliance 4: resolveDispositionLeadUpdate sets doNotCall on DO_NOT_CALL and WRONG_NUMBER outcomes', () => {
  const dncUpdate = resolveDispositionLeadUpdate({
    outcome: 'DO_NOT_CALL',
    currentStatus: 'CONTACTED',
    currentEnrichmentLog: '',
    currentRawIntelligence: {},
    currentAuditLog: [],
    notesSummary: 'Prospect requested opt-out',
    nextFollowUpAt: null,
    actorName: 'Caller 1',
    actorRole: 'SALES',
  });
  assert.equal(dncUpdate.status, 'DISQUALIFIED');
  assert.equal(dncUpdate.doNotCall, true);
  assert.equal(dncUpdate.doNotCallReason, 'DO_NOT_CALL');
  assert.ok(dncUpdate.doNotCallAt instanceof Date);

  const wrongUpdate = resolveDispositionLeadUpdate({
    outcome: 'WRONG_NUMBER',
    currentStatus: 'NEW',
    currentEnrichmentLog: '',
    currentRawIntelligence: {},
    currentAuditLog: [],
    notesSummary: 'Wrong party',
    nextFollowUpAt: null,
    actorName: 'Caller 1',
    actorRole: 'SALES',
  });
  assert.equal(wrongUpdate.status, 'DISQUALIFIED');
  assert.equal(wrongUpdate.doNotCall, true);
  assert.equal(wrongUpdate.doNotCallReason, 'WRONG_NUMBER');
});

test('Compliance 5: normalizeCompanySuppressionKey normalizes company names safely', () => {
  assert.equal(normalizeCompanySuppressionKey('Acme Tech Pvt. Ltd.'), 'acmetech');
});
