import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatPhoneForDisplay,
  getAllNumbersForLead,
  buildLeadJourneySteps,
  canConvertToEnquiry,
  type LeadItem,
} from '../src/app/(dashboard)/lead-engine/components/leadHelpers';

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full));
    else out.push(full);
  }
  return out;
}

test('Lead UI 1: Phone formatting and deduplication normalize Indian numbers accurately', () => {
  assert.equal(formatPhoneForDisplay('9898123456'), '+91 9898123456');
  assert.equal(formatPhoneForDisplay('079-26851234'), '079 26851234');

  const lead = {
    id: 'l1',
    leadCode: 'DF-LEAD-2026-00001',
    companyName: 'Apex Tech',
    category: 'IT_TECH',
    city: 'Ahmedabad',
    commercialFit: 'COMMERCIAL_EXCLUSIVE',
    qualityScore: 90,
    leadTier: 'A+',
    status: 'NEW',
    phone: '+91 98981 23456',
    whatsappPhone: '+919898123456',
    primaryDecisionMaker: { name: 'R. Patel', phone: '9898123456', isDirectVerified: true },
    createdAt: new Date().toISOString(),
  } as LeadItem;

  const numbers = getAllNumbersForLead(lead);
  assert.equal(numbers.length, 1);
  assert.equal(numbers[0].isVerifiedDirect, true);
});

test('Lead UI 2: Journey steps use real dates and dash placeholder instead of fabricated dates', () => {
  const lead = {
    id: 'l2',
    leadCode: 'DF-LEAD-2026-00002',
    companyName: 'Orbit Systems',
    category: 'CORPORATE_OFFICE',
    city: 'Gandhinagar',
    commercialFit: 'COMMERCIAL_EXCLUSIVE',
    qualityScore: 85,
    leadTier: 'A',
    status: 'NEW',
    createdAt: '2026-05-01T10:00:00.000Z',
  } as LeadItem;

  const steps = buildLeadJourneySteps(lead);
  assert.equal(steps.length, 5);
  assert.equal(steps[0].completed, true);
  assert.equal(steps[1].completed, false);
  assert.equal(steps[1].dateLabel, '–');
  assert.equal(canConvertToEnquiry(lead).allowed, false);
});

test('Lead UI 3: Zero em dashes, zero ADMIN checks, and conversion gate present across UI modules', () => {
  const uiDir = path.join(process.cwd(), 'src/app/(dashboard)/lead-engine');
  const files = collectFiles(uiDir);
  assert.ok(files.length >= 10, 'Expected modularized UI files under lead-engine');

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!content.includes('\u2014'), `Found forbidden em dash in ${file}`);
    assert.ok(!content.includes("=== 'ADMIN'"), `Found stale ADMIN role check in ${file}`);
  }

  const clientCode = fs.readFileSync(path.join(uiDir, 'LeadEngineClient.tsx'), 'utf8');
  assert.ok(clientCode.includes('canConvertToEnquiry'), 'Client must enforce canConvertToEnquiry');
  assert.ok(clientCode.includes('le-enq-btn-disabled'), 'Client must style disabled Enquiry button');
  assert.ok(clientCode.includes('__UNASSIGN__'), 'Client must expose Unassign option');
  assert.ok(clientCode.includes('/api/lead-engine/notes'), 'Client must wire persistent notes endpoint');
  assert.ok(clientCode.includes('AddManualLeadModal'), 'Client must wire manual lead creation modal');

  const leadsRoute = fs.readFileSync(path.join(process.cwd(), 'src/app/api/lead-engine/leads/route.ts'), 'utf8');
  assert.ok(leadsRoute.includes('export async function POST'), 'Leads route must expose POST handler for manual leads');
  assert.ok(!leadsRoute.includes('\u2014'), 'Found forbidden em dash in leads/route.ts');
});
