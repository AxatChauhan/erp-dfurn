const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Lead Engine Production Suite: Configuration & Zero Outreach Script Policy', () => {
  const { LEAD_CATEGORIES, ZONES, getWhatsAppBrandIntroMessage } = require('../src/lib/lead-engine/config');

  // Verify core commercial B2B categories exist
  assert.ok(LEAD_CATEGORIES.TOWER_SWEEP, 'TOWER_SWEEP category must exist');
  assert.ok(LEAD_CATEGORIES.CORPORATE_OFFICE, 'CORPORATE_OFFICE category must exist');
  assert.ok(LEAD_CATEGORIES.IT_TECH, 'IT_TECH category must exist');
  assert.ok(LEAD_CATEGORIES.INDUSTRIAL_FACTORY, 'INDUSTRIAL_FACTORY category must exist');
  assert.ok(LEAD_CATEGORIES.EDU_INSTITUTE, 'EDU_INSTITUTE category must exist');
  assert.ok(LEAD_CATEGORIES.HEALTHCARE_LAB, 'HEALTHCARE_LAB category must exist');
  assert.ok(LEAD_CATEGORIES.COWORKING, 'COWORKING category must exist');
  assert.ok(LEAD_CATEGORIES.ARCHITECT, 'ARCHITECT category must exist');

  // Verify Zones include Ahmedabad & GIDC industrial estates
  assert.ok(ZONES.includes('Bodakdev'));
  assert.ok(ZONES.includes('GIFT City'));
  assert.ok(ZONES.includes('SG Highway'));
  assert.ok(ZONES.includes('Sanand GIDC'));

  // Zero outreach script mandate: returns empty string so reps use direct chat / documents
  const encodedMsg = getWhatsAppBrandIntroMessage('Tech Corp India', 'Ar. Rajiv Patel');
  assert.strictEqual(encodedMsg, '');
});

test('Lead Engine Production Suite: Phone Normalization & WhatsApp Detection', () => {
  const { normalizeIndianPhone } = require('../src/lib/lead-engine/enricher');

  // Standard 10-digit Indian mobile
  const r1 = normalizeIndianPhone('9898123456');
  assert.strictEqual(r1.phone, '+91 98981 23456');
  assert.strictEqual(r1.whatsappPhone, '+919898123456');

  // With +91 prefix and dashes
  const r2 = normalizeIndianPhone('+91-98981-23456');
  assert.strictEqual(r2.phone, '+91 98981 23456');
  assert.strictEqual(r2.whatsappPhone, '+919898123456');

  // Landline (Ahmedabad 079)
  const r3 = normalizeIndianPhone('079-26851234');
  assert.strictEqual(r3.whatsappPhone, null, 'Landlines must not be assigned a WhatsApp link');
});

test('Lead Engine Production Suite: 5D Composite Scoring & Tier Calculation', () => {
  const { computeLeadScore } = require('../src/lib/lead-engine/scorer');

  // Tier A+ Lead (High Commercial Fit + Decision Maker + WhatsApp + Email + Rating)
  const tierAPlus = computeLeadScore(
    {
      commercialFit: 'COMMERCIAL_EXCLUSIVE',
      contactPerson: 'Ar. Rajesh Mehta',
      whatsappPhone: '+919898123456',
      phone: '+91 98981 23456',
      email: 'rajesh@designstudio.com',
      socialLinks: { linkedin: 'https://linkedin.com/in/rajesh' },
    },
    4.8,
    45,
    true
  );

  assert.ok(tierAPlus.qualityScore >= 80, `Tier A+ score must be >= 80, got ${tierAPlus.qualityScore}`);
  assert.strictEqual(tierAPlus.leadTier, 'A+');

  // Tier C Lead (Residential Only, No decision maker, low reviews)
  const tierC = computeLeadScore(
    {
      commercialFit: 'RESIDENTIAL_ONLY',
      contactPerson: null,
      whatsappPhone: null,
      phone: null,
      email: null,
      socialLinks: {},
    },
    3.2,
    2,
    false
  );

  assert.ok(tierC.qualityScore < 50, `Tier C score must be < 50, got ${tierC.qualityScore}`);
  assert.strictEqual(tierC.leadTier, 'C');
});

test('Lead Engine Production Suite: Zero Em Dash Owner Mandate Compliance', () => {
  const filesToCheck = [
    'src/lib/lead-engine/config.ts',
    'src/lib/lead-engine/enricher.ts',
    'src/lib/lead-engine/scorer.ts',
    'src/lib/lead-engine/mutex.ts',
    'src/lib/lead-engine/crawler.ts',
    'src/app/api/lead-engine/jobs/route.ts',
    'src/app/api/lead-engine/leads/route.ts',
    'src/app/api/lead-engine/convert/route.ts',
    'src/app/(dashboard)/lead-engine/page.tsx',
  ];

  for (const relPath of filesToCheck) {
    const fullPath = path.join(__dirname, '..', relPath);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, 'utf8');

    // Unicode \u2014 is the Em Dash '—'
    const hasEmDash = content.includes('\u2014') || content.includes('—');
    assert.strictEqual(
      hasEmDash,
      false,
      `Violation in ${relPath}: Em dash detected! Must use en dash (\u2013) or middle dot (\u00B7)`
    );
  }
});
