import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DIGEST_TIME_IST,
  formatDigestBody,
  formatTime12h,
  getIstClockParts,
  isValidDigestTime,
  parseDigestMinutes,
} from '../src/lib/telephony/admin-notifications';

test('AdminNotif 1: default digest time is 6:15 PM IST (18:15)', () => {
  assert.equal(DEFAULT_DIGEST_TIME_IST, '18:15');
  assert.equal(formatTime12h(DEFAULT_DIGEST_TIME_IST), '6:15 PM IST');
  assert.equal(parseDigestMinutes('18:15'), 18 * 60 + 15);
});

test('AdminNotif 2: validates 24h HH:mm strings strictly', () => {
  assert.equal(isValidDigestTime('18:15'), true);
  assert.equal(isValidDigestTime('00:00'), true);
  assert.equal(isValidDigestTime('23:59'), true);
  assert.equal(isValidDigestTime('6:15'), false);
  assert.equal(isValidDigestTime('24:00'), false);
  assert.equal(isValidDigestTime('18:60'), false);
});

test('AdminNotif 3: converts 12:45 UTC accurately to 18:15 IST (1095 minutes)', () => {
  const ist = getIstClockParts(new Date('2026-12-08T12:45:00.000Z'));
  assert.equal(ist.dateStr, '2026-12-08');
  assert.equal(ist.minutesSinceMidnight, 18 * 60 + 15);
});

test('AdminNotif 4: formatDigestBody summarizes metrics without em dashes', () => {
  const body = formatDigestBody({
    callsCount: 24,
    connectedCount: 11,
    visitsCompletedCount: 3,
    conversionsCount: 2,
    pendingAiCount: 9,
  });
  assert.equal(body.includes('\u2014'), false);
  assert.ok(body.includes('24 calls (11 connected)'));
  assert.ok(body.includes('3 site visits'));
  assert.ok(body.includes('2 converted'));
  assert.ok(body.includes('9 pending AI'));
});
