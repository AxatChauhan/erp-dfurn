import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  maskAadhaarForStorage,
  maskEmployeeSensitiveFields,
} from '../src/lib/hrm/employee-privacy';
import { ensureEnquirySessionAccess } from '../src/lib/enquiries/access';
import { getAuthenticatedSession, signSessionToken } from '../src/lib/auth';

test('HRM Privacy 1: maskAadhaarForStorage retains only last 4 digits', () => {
  assert.equal(maskAadhaarForStorage('1234 5678 9012'), 'XXXX XXXX 9012');
  assert.equal(maskAadhaarForStorage('123456789012'), 'XXXX XXXX 9012');
  assert.equal(maskAadhaarForStorage('   '), null);
});

test('HRM Privacy 2: maskEmployeeSensitiveFields masks KYC/banking for non-SUPER_ADMIN', () => {
  const raw = {
    id: 'emp-1',
    name: 'Test Rep',
    aadhaarNumber: 'XXXX XXXX 9012',
    panNumber: 'ABCDE1234F',
    accountNumber: '123456789012',
    bankName: 'HDFC',
    ifscCode: 'HDFC0001234',
    baseRate: 45000,
  };

  const managerView = maskEmployeeSensitiveFields(raw, 'MANAGER');
  assert.equal(managerView.aadhaarNumber, '•••• •••• 9012');
  assert.equal(managerView.panNumber, '••••••234F');
  assert.equal(managerView.accountNumber, '••••••••9012');
  assert.equal(managerView.bankName, '••••');
  assert.equal(managerView.ifscCode, null);
  assert.equal(managerView.baseRate, null);

  const adminView = maskEmployeeSensitiveFields(raw, 'SUPER_ADMIN');
  assert.equal(adminView.panNumber, 'ABCDE1234F');
  assert.equal(adminView.baseRate, 45000);
});

test('Enquiry RBAC 3: ensureEnquirySessionAccess restricts SALES to own enquiries', () => {
  const enq = { salespersonId: 'emp-1', enteredById: 'usr-1' };
  const ownerRes = ensureEnquirySessionAccess(enq, {
    userId: 'usr-2',
    username: 'sales1',
    name: 'Sales 1',
    role: 'SALES',
    employeeId: 'emp-1',
    exp: 9999999999,
  });
  assert.equal(ownerRes, null);

  const strangerRes = ensureEnquirySessionAccess(enq, {
    userId: 'usr-9',
    username: 'sales9',
    name: 'Sales 9',
    role: 'SALES',
    employeeId: 'emp-9',
    exp: 9999999999,
  });
  assert.notEqual(strangerRes, null);
  assert.equal(strangerRes?.status, 403);
});

test('Auth Bearer 4: getAuthenticatedSession verifies Authorization Bearer header', async () => {
  const token = await signSessionToken({
    userId: 'usr-mob',
    username: 'mobile_rep',
    name: 'Mobile Rep',
    role: 'SALES',
    employeeId: 'emp-mob',
  });
  const req = new Request('https://optimistic-carson-one.vercel.app/api/telephony/leads', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const session = await getAuthenticatedSession(req);
  assert.ok(session);
  assert.equal(session?.userId, 'usr-mob');
  assert.equal(session?.employeeId, 'emp-mob');
});

test('Privacy & Quote UI 5: Zero em dashes and no fake 24AAAAA0000A1Z5 GSTIN', () => {
  const privacySrc = fs.readFileSync(path.join(process.cwd(), 'src/app/privacy/page.tsx'), 'utf8');
  const quotePdfSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/quotations/quotePdfGenerator.ts'),
    'utf8'
  );
  const analyticsModalSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/app/(dashboard)/lead-engine/components/AnalystActivityModal.tsx'),
    'utf8'
  );
  assert.equal(privacySrc.includes('\u2014'), false);
  assert.equal(analyticsModalSrc.includes('\u2014'), false);
  assert.equal(quotePdfSrc.includes('24AAAAA0000A1Z5'), false);
  assert.equal(quotePdfSrc.includes('50200012345678'), false);
});
