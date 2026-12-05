import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canConvertToEnquiry,
  buildLeadWhereClause,
  isManagerOrAdminRole,
} from '../src/lib/lead-engine/lead-service';
import {
  normalizeSiteVisitProducts,
  normalizeSiteVisitMeasurements,
} from '../src/lib/lead-engine/lead-rules';
import { buildLeadToEnquiryTransfer } from '../src/lib/lead-engine/conversion-mapper';

test('Lead Workflow 1: canConvertToEnquiry strictly requires contacted + INTERESTED/QUALIFIED state', () => {
  // Blocked states
  assert.equal(canConvertToEnquiry({ status: 'NEW' }).allowed, false);
  assert.equal(canConvertToEnquiry({ status: 'CONTACTED', rawIntelligence: { leadStageDates: { contactedAt: '2026-12-05T10:00:00Z' } } }).allowed, false);
  assert.equal(canConvertToEnquiry({ status: 'FOLLOW_UP', rawIntelligence: { leadStageDates: { contactedAt: '2026-12-05T10:00:00Z' } } }).allowed, false);
  assert.equal(canConvertToEnquiry({ status: 'DISQUALIFIED', rawIntelligence: { leadStageDates: { contactedAt: '2026-12-05T10:00:00Z' } } }).allowed, false);

  // Blocked if INTERESTED without any prior contact
  assert.equal(canConvertToEnquiry({ status: 'INTERESTED', rawIntelligence: {}, callSessions: [] }).allowed, false);

  // Blocked if already converted
  assert.equal(
    canConvertToEnquiry({
      status: 'INTERESTED',
      convertedEnquiryId: 'enq-1',
      rawIntelligence: { leadStageDates: { contactedAt: '2026-12-05T10:00:00Z' } },
    }).allowed,
    false
  );

  // Allowed when contacted via stage date + INTERESTED
  assert.equal(
    canConvertToEnquiry({
      status: 'INTERESTED',
      rawIntelligence: { leadStageDates: { contactedAt: '2026-12-05T10:00:00Z' } },
    }).allowed,
    true
  );

  // Allowed when contacted via call session + INTERESTED
  assert.equal(
    canConvertToEnquiry({
      status: 'INTERESTED',
      _count: { callSessions: 1 },
    }).allowed,
    true
  );

  // Allowed when contacted via auditLog + QUALIFIED
  assert.equal(
    canConvertToEnquiry({
      status: 'QUALIFIED',
      auditLog: [{ action: 'STATUS_TRANSITION', newStatus: 'CONTACTED' }],
    }).allowed,
    true
  );
});

test('Lead Workflow 2: buildLeadWhereClause composes bossPriorityOnly and search without clobbering OR', () => {
  const adminSession = {
    userId: 'u-admin',
    username: 'admin',
    name: 'Admin',
    role: 'SUPER_ADMIN',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };

  const where = buildLeadWhereClause(
    {
      bossPriorityOnly: true,
      search: 'Infotech',
      zone: 'SG Highway',
      assignedToId: 'UNASSIGNED',
      status: 'INTERESTED',
    },
    adminSession
  );

  assert.equal(where.assignedToId, null);
  assert.equal(where.status, 'INTERESTED');
  assert.ok(Array.isArray(where.AND), 'Must compose multiple OR filters inside where.AND');
  assert.equal(where.AND.length, 3, 'Must preserve bossPriorityOnly, search, and zone filters simultaneously');

  const salesSession = {
    userId: 'u-sales',
    username: 'sales',
    name: 'Sales',
    role: 'SALES',
    employeeId: 'emp-42',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  const salesWhere = buildLeadWhereClause({ assignedTo: 'emp-other' }, salesSession);
  assert.equal(salesWhere.assignedToId, 'emp-42', 'Sales role cannot override assignedTo scope');
});

test('Lead Workflow 3: isManagerOrAdminRole restricts assignment and deletion to SUPER_ADMIN and MANAGER', () => {
  assert.equal(isManagerOrAdminRole('SUPER_ADMIN'), true);
  assert.equal(isManagerOrAdminRole('MANAGER'), true);
  assert.equal(isManagerOrAdminRole('SALES'), false);
  assert.equal(isManagerOrAdminRole('USER'), false);
  assert.equal(isManagerOrAdminRole('LEAD_ANALYST'), false);
  assert.equal(isManagerOrAdminRole('LEAD_ANALYST_TEST_1'), false);
});

test('Lead Workflow 4: normalizeSiteVisitProducts and buildLeadToEnquiryTransfer preserve exact products, qty, dims, and lead metadata', () => {
  const androidProducts = [
    {
      quantity: 3,
      productId: 'mp-flow',
      dimensions: { l: 650, b: 650, h: 1150 },
      productCode: 'WKSP-OCH-0038',
      productName: 'FlowSpin',
    },
    {
      qty: 2,
      masterProductId: 'mp-sway',
      l: 700,
      b: 600,
      h: 1100,
      productName: 'Swaylo',
      notes: 'Mesh back black',
    },
  ];

  const normalized = normalizeSiteVisitProducts(androidProducts);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].quantity, 3);
  assert.equal(normalized[0].dimensionsLabel, 'L 650 × B 650 × H 1150 mm');
  assert.equal(normalized[0].productCode, 'WKSP-OCH-0038');
  assert.equal(normalized[1].quantity, 2);
  assert.equal(normalized[1].dimensionsLabel, 'L 700 × B 600 × H 1100 mm');

  const normalizedMeas = normalizeSiteVisitMeasurements([
    { roomName: 'Main Hall', length: 6000, breadth: 4500, height: 3000, unit: 'mm' },
  ]);
  assert.equal(normalizedMeas[0].areaName, 'Main Hall');
  assert.equal(normalizedMeas[0].dimensionsLabel, 'L 6000 × B 4500 × H 3000 mm');

  const masterById = new Map<string, any>([
    ['mp-flow', { id: 'mp-flow', code: 'WKSP-OCH-0038', name: 'FlowSpin', baseSellingRate: 12000, categoryId: 'cat-och' }],
  ]);

  const transfer = buildLeadToEnquiryTransfer({
    lead: {
      id: 'lead-1',
      leadCode: 'DF-LEAD-2026-0022',
      companyName: 'Apex Workspaces Pvt Ltd',
      contactPerson: 'Rohan Mehta',
      phone: '+91 98981 23456',
      whatsappPhone: '+919898123456',
      email: 'rohan@apex.in',
      address: 'SG Highway, Ahmedabad',
      city: 'Ahmedabad',
      category: 'CORPORATE_OFFICE',
      segment: 'COMM-WKSP',
      qualityScore: 95,
      leadTier: 'A+',
      bossNotes: 'High priority ergonomic chair tender',
      socialLinks: { gstinIntel: { gstin: '24AAAAA0000A1Z5' } },
      auditLog: [{ action: 'CALLER_NOTE', note: 'Asked for 3 FlowSpin chairs', changedBy: 'Pooja Verma', timestamp: '2026-12-05T07:00:00Z' }],
    },
    siteVisits: [
      {
        visitCode: 'DF-VST-1',
        propertyType: 'Commercial Office',
        siteReadiness: 'Flooring Done',
        liftAvailable: true,
        loadingBayAccess: true,
        powerReady: false,
        floorPlanAvailable: true,
        metContactName: 'Rohan Mehta',
        visitNotes: 'Verified 2nd floor hall',
        productRequirements: androidProducts,
        measurements: [{ roomName: 'Main Hall', length: 6000, breadth: 4500, height: 3000, unit: 'mm' }],
      },
    ],
    callSessions: [
      { outcome: 'INTERESTED', durationFormatted: '2m 15s', quickNotes: 'Confirmed budget', createdAt: '2026-12-05T06:30:00Z', rep: { name: 'Pooja Verma' } },
    ],
    masterById,
    masterByCode: new Map(),
    fallbackCategoryId: 'cat-fallback',
    convertedByName: 'Pooja Verma',
  });

  assert.equal(transfer.enquiryItems.length, 3);
  assert.equal(transfer.enquiryItems[0].quantity, 3);
  assert.equal(transfer.enquiryItems[0].expectedDimensions, 'L 650 × B 650 × H 1150 mm');
  assert.equal(transfer.enquiryItems[0].refId, 'mp-flow');
  assert.equal(transfer.enquiryItems[0].total, 36000);
  assert.equal(transfer.inferredCategoryId, 'cat-och');
  assert.equal(transfer.opportunityValue, 36000);
  assert.equal(transfer.clientTaxId, '24AAAAA0000A1Z5');
  assert.equal(transfer.clientAddresses.length, 1);
  assert.equal(transfer.communicationLogs.length, 3);
  assert.ok(transfer.brief.includes('FlowSpin'));
  assert.ok(transfer.notes.includes('High priority ergonomic chair tender'));
});
