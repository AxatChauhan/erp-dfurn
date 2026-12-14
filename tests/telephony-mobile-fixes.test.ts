import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractPhoneLast10,
  isSyntheticPhoneLeadId,
  normalizeSiteChecklistInput,
} from '../src/lib/telephony/mobile-helpers';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordFailedLogin,
} from '../src/lib/auth-rate-limit';
import { getIstDayWindow, todayCodeDate } from '../src/lib/dates';

test('Outreach 1: detects synthetic PHONE- leadId and extracts last 10 digits', () => {
  assert.equal(isSyntheticPhoneLeadId('PHONE-919825012345'), true);
  assert.equal(isSyntheticPhoneLeadId('550e8400-e29b-41d4-a716-446655440000'), false);
  assert.equal(extractPhoneLast10('+91 98250-12345'), '9825012345');
  assert.equal(extractPhoneLast10('PHONE-919825012345'), '9825012345');
});

test('SiteVisit 1: normalizeSiteChecklistInput reads siteChecklist and falls back to checklist or top-level', () => {
  const fromSiteChecklist = normalizeSiteChecklistInput({
    siteChecklist: { liftAvailable: false, loadingBayAccess: true, powerReady: true, floorPlanAvailable: true },
  });
  assert.deepEqual(fromSiteChecklist, {
    liftAvailable: false,
    loadingBayAccess: true,
    powerReady: true,
    floorPlanAvailable: true,
  });

  const fromLegacyChecklist = normalizeSiteChecklistInput({
    checklist: { liftAvailable: true, loadingBayAccess: false, powerReady: true, floorPlanAvailable: false },
  });
  assert.deepEqual(fromLegacyChecklist, {
    liftAvailable: true,
    loadingBayAccess: false,
    powerReady: true,
    floorPlanAvailable: false,
  });
});

test('AuthRateLimit 1: blocks after 5 failed attempts within window and resets on success', () => {
  const key = 'test-ip:testuser';
  clearLoginFailures(key);
  for (let i = 0; i < 5; i++) {
    assert.equal(checkLoginRateLimit(key).allowed, true);
    recordFailedLogin(key);
  }
  const blocked = checkLoginRateLimit(key);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
  clearLoginFailures(key);
  assert.equal(checkLoginRateLimit(key).allowed, true);
});

test('Dates 1: getIstDayWindow and todayCodeDate resolve Asia/Kolkata day even across midnight UTC', () => {
  // 2026-12-14 20:00 UTC is 2026-12-15 01:30 IST
  const lateNightUtc = new Date('2026-12-14T20:00:00.000Z');
  const win = getIstDayWindow(lateNightUtc);
  assert.equal(win.isoDateIst, '2026-12-15');
  assert.equal(todayCodeDate(lateNightUtc), '15122026');
  assert.equal(win.startUtc.toISOString(), '2026-12-14T18:30:00.000Z');
  assert.equal(win.endUtc.toISOString(), '2026-12-15T18:30:00.000Z');
});
