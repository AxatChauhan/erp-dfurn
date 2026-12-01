import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPlausibleIndianMobile,
  normalizeIndianPhone,
  sanitizeMapsWebsiteUrl,
} from '../src/lib/lead-engine/enricher';

describe('ERP Built-in Lead Engine Enricher Safety', () => {
  it('cleans Indian mobile and STD landline formats accurately', () => {
    assert.deepEqual(normalizeIndianPhone('+91 75889 30370'), {
      phone: '+91 75889 30370',
      whatsappPhone: '+917588930370',
    });
    assert.deepEqual(normalizeIndianPhone('9107940081681'), {
      phone: '079-4008 1681',
      whatsappPhone: null,
    });
    assert.deepEqual(normalizeIndianPhone('6889360800'), {
      phone: null,
      whatsappPhone: null,
    });
    assert.equal(isPlausibleIndianMobile('9149480784'), true);
    assert.equal(isPlausibleIndianMobile('6351755091'), true);
    assert.equal(isPlausibleIndianMobile('6155308606'), false);
    assert.equal(isPlausibleIndianMobile('6889360800'), false);
  });

  it('unwraps Google /aclk ad links and rejects broken relative redirect paths', () => {
    assert.equal(sanitizeMapsWebsiteUrl('/aclk?sa=L&gclid=abc'), null);
    assert.equal(
      sanitizeMapsWebsiteUrl('https://www.google.com/aclk?adurl=https%3A%2F%2Fdfurn.in%2Fcommercial%3Futm_source%3Dmaps'),
      'https://dfurn.in/commercial'
    );
  });
});
