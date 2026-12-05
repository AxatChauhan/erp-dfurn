import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canConvertToEnquiry,
  buildLeadWhereClause,
  isManagerOrAdminRole,
} from '../src/lib/lead-engine/lead-service';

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
