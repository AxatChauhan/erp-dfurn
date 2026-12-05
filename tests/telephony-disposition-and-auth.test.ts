import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDispositionLeadUpdate } from '../src/lib/telephony/disposition-mapper';
import { uploadMediaToSupabase } from '../src/lib/telephony/supabase-storage';

test('Telephony 1: resolveDispositionLeadUpdate maps outcomes to canonical LeadEngineItem statuses & timestamps', () => {
  const followDate = new Date('2026-12-06T11:00:00.000Z');

  const interested = resolveDispositionLeadUpdate({
    outcome: 'INTERESTED_CATALOG',
    currentStatus: 'NEW',
    currentEnrichmentLog: '',
    currentRawIntelligence: {},
    currentAuditLog: [],
    notesSummary: 'Send 2026 modular catalog',
    nextFollowUpAt: null,
    actorName: 'Aarav',
    actorRole: 'LEAD_ANALYST',
  });
  assert.equal(interested.status, 'INTERESTED');
  assert.ok((interested.rawIntelligence as any).leadStageDates.contactedAt, 'must stamp contactedAt');
  assert.ok((interested.rawIntelligence as any).leadStageDates.interestedAt, 'must stamp interestedAt');
  assert.equal((interested.auditLog as any[]).length, 1);

  const quote = resolveDispositionLeadUpdate({
    outcome: 'QUOTE_REQUESTED',
    currentStatus: 'CONTACTED',
    currentEnrichmentLog: '',
    currentRawIntelligence: { leadStageDates: { contactedAt: '2026-12-05T10:00:00.000Z' } },
    currentAuditLog: [],
    notesSummary: 'Needs 40 workstations quote',
    nextFollowUpAt: null,
    actorName: 'Aarav',
    actorRole: 'LEAD_ANALYST',
  });
  assert.equal(quote.status, 'QUALIFIED');
  assert.ok((quote.rawIntelligence as any).leadStageDates.qualifiedAt);

  const followUp = resolveDispositionLeadUpdate({
    outcome: 'FOLLOW_UP',
    currentStatus: 'CONTACTED',
    currentEnrichmentLog: '',
    currentRawIntelligence: {},
    currentAuditLog: [],
    notesSummary: 'Call tomorrow morning',
    nextFollowUpAt: followDate,
    actorName: 'Aarav',
    actorRole: 'LEAD_ANALYST',
  });
  assert.equal(followUp.status, 'FOLLOW_UP');
  assert.equal(followUp.nextFollowUpAt?.toISOString(), followDate.toISOString());

  const wrongNumber = resolveDispositionLeadUpdate({
    outcome: 'WRONG_NUMBER',
    currentStatus: 'NEW',
    currentEnrichmentLog: '',
    currentRawIntelligence: {},
    currentAuditLog: [],
    notesSummary: 'Disconnected number',
    nextFollowUpAt: null,
    actorName: 'Aarav',
    actorRole: 'LEAD_ANALYST',
  });
  assert.equal(wrongNumber.status, 'DISQUALIFIED');
});

test('Telephony 2: uploadMediaToSupabase returns failure without fake local fallback when service role key is missing', async () => {
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const res = await uploadMediaToSupabase({
      bucket: 'site-photos',
      buffer: Buffer.from('test-image'),
      fileName: 'site.jpg',
      todayDate: '2026-12-05',
    });
    assert.equal(res.success, false);
    assert.equal(res.publicUrl, '');
    assert.match(res.error || '', /SUPABASE_SERVICE_ROLE_KEY/);
  } finally {
    if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});
