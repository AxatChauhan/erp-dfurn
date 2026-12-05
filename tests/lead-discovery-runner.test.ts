import test from 'node:test';
import assert from 'node:assert/strict';
import { isJobStale } from '../src/lib/lead-engine/mutex';
import { resolveCityForArea } from '../src/lib/lead-engine/scout-runner';

test('Discovery 1: isJobStale detects jobs stuck longer than 15 minutes', () => {
  const now = Date.now();
  assert.equal(isJobStale(new Date(now - 5 * 60 * 1000), now), false);
  assert.equal(isJobStale(new Date(now - 20 * 60 * 1000), now), true);
});

test('Discovery 2: resolveCityForArea maps Gandhinagar zones accurately instead of hardcoding Ahmedabad', () => {
  assert.equal(resolveCityForArea('GIFT City'), 'Gandhinagar');
  assert.equal(resolveCityForArea('InfoCity Gandhinagar'), 'Gandhinagar');
  assert.equal(resolveCityForArea('SG Highway'), 'Ahmedabad');
  assert.equal(resolveCityForArea('Sanand GIDC'), 'Ahmedabad');
});
