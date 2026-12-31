const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Delivery & Install Rules: checklist normalization, OTP handover validation, and slot checks', () => {
  const rules = require(path.join(ROOT, 'src/lib/d2c/delivery-rules.ts'));

  const otp = rules.generateHandoverOtp();
  assert.match(otp, /^\d{4}$/, 'Handover OTP must be 4 digits');

  const checklist = rules.normalizeInstallChecklist([
    { key: 'packaging_inspected', done: true, note: 'Zero scratches' },
  ]);
  assert.equal(checklist.length, 6);
  assert.equal(checklist[0].done, true);
  assert.equal(checklist[0].note, 'Zero scratches');
  assert.equal(checklist[1].done, false);

  // Completion fails when required checks incomplete
  const failIncomplete = rules.validateInstallCompletion({
    expectedOtp: '4821',
    otpInput: '4821',
    checklist,
    customerSignName: 'Aarav Patel',
  });
  assert.equal(failIncomplete.ok, false);

  const allDone = checklist.map((c) => ({ ...c, done: true }));

  // Completion fails on wrong OTP without override
  const failOtp = rules.validateInstallCompletion({
    expectedOtp: '4821',
    otpInput: '0000',
    checklist: allDone,
    customerSignName: 'Aarav Patel',
  });
  assert.equal(failOtp.ok, false);

  // Completion succeeds on matching OTP + checklist + sign-off
  const okPass = rules.validateInstallCompletion({
    expectedOtp: '4821',
    otpInput: '4821',
    checklist: allDone,
    customerSignName: 'Aarav Patel',
  });
  assert.equal(okPass.ok, true);
  assert.equal(okPass.otpVerifiedNow, true);

  // Admin override succeeds even without OTP when authorized
  const adminOk = rules.validateInstallCompletion({
    expectedOtp: '4821',
    otpInput: '',
    checklist,
    customerSignName: '',
    adminOverride: true,
  });
  assert.equal(adminOk.ok, true);

  const badSlot = rules.validateRescheduleSlot('12-01-2027', '');
  assert.equal(badSlot.ok, false);

  const goodSlot = rules.validateRescheduleSlot('2027-01-10', '10:00 AM to 1:00 PM');
  assert.equal(goodSlot.ok, true);
});
