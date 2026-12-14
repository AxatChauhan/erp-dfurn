import test from 'node:test';
import assert from 'node:assert/strict';
import { extractVerifiedOfficeSqFt, formatOfficeSqFt } from '../src/lib/lead-engine/sqft-extractor';

test('SqFt Extractor 1: extracts explicit office, facility, campus, or premises sq.ft', () => {
  assert.equal(extractVerifiedOfficeSqFt('Our 15,000 sq.ft corporate office on SG Highway'), 15000);
  assert.equal(extractVerifiedOfficeSqFt('50,000 sqft manufacturing plant in Sanand GIDC'), 50000);
  assert.equal(extractVerifiedOfficeSqFt('Spread across 8500 square feet workspace in Bodakdev'), 8500);
});

test('SqFt Extractor 2: returns null when sq.ft is not explicitly mentioned or is non-premises size', () => {
  assert.equal(extractVerifiedOfficeSqFt('Leading IT software company in Ahmedabad with 120 engineers'), null);
  assert.equal(extractVerifiedOfficeSqFt('120 sq.ft executive desk area'), null);
  assert.equal(extractVerifiedOfficeSqFt(''), null);
  assert.equal(extractVerifiedOfficeSqFt(null), null);
});

test('SqFt Extractor 3: formatOfficeSqFt formats verified integer cleanly or returns null', () => {
  assert.equal(formatOfficeSqFt(15000), '15,000 sq.ft');
  assert.equal(formatOfficeSqFt(null), null);
  assert.equal(formatOfficeSqFt(0), null);
});
