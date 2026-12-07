import { canTransitionLeadStatus } from '@/lib/lead-engine/lead-rules';

export const OUTCOME_LABELS: Record<string, string> = {
  INTERESTED_CATALOG: 'Interested: Send Catalog',
  QUOTE_REQUESTED: 'Need Workstation Quote',
  FOLLOW_UP: 'Follow Up Scheduled',
  GATEKEEPER: 'Gatekeeper Refused / Transferred',
  BUSY_CALLBACK: 'Busy / Callback Requested',
  NOT_ICP: 'Not ICP / Residential Only',
  WRONG_NUMBER: 'Wrong / Inactive Number',
};

const DISPOSITION_TO_LEAD_STATUS: Record<string, string> = {
  INTERESTED_CATALOG: 'INTERESTED',
  QUOTE_REQUESTED: 'QUALIFIED',
  FOLLOW_UP: 'FOLLOW_UP',
  BUSY_CALLBACK: 'FOLLOW_UP',
  GATEKEEPER: 'CONTACTED',
  NOT_ICP: 'DISQUALIFIED',
  WRONG_NUMBER: 'DISQUALIFIED',
};

export interface DispositionLeadUpdateParams {
  outcome: string;
  currentStatus?: string | null;
  currentEnrichmentLog?: string | null;
  currentRawIntelligence?: unknown;
  currentAuditLog?: unknown;
  notesSummary: string | null;
  nextFollowUpAt: Date | null;
  actorName: string;
  actorRole: string;
}

export function resolveDispositionLeadUpdate(params: DispositionLeadUpdateParams): {
  status: string;
  icpVerdictReason?: string;
  nextFollowUpAt?: Date | null;
  enrichmentLog: string;
  rawIntelligence: Record<string, any>;
  auditLog: any[];
} {
  const {
    outcome,
    currentStatus,
    currentEnrichmentLog,
    currentRawIntelligence,
    currentAuditLog,
    notesSummary,
    nextFollowUpAt,
    actorName,
    actorRole,
  } = params;

  const nowIso = new Date().toISOString();
  const baseStatus = currentStatus || 'NEW';
  const mappedStatus = DISPOSITION_TO_LEAD_STATUS[outcome] || baseStatus;
  // Never regress a lead backward from an already-advanced or converted stage
  const transition = canTransitionLeadStatus(baseStatus, mappedStatus);
  const finalStatus = transition.allowed ? mappedStatus : baseStatus;

  const existingRaw =
    currentRawIntelligence && typeof currentRawIntelligence === 'object'
      ? ({ ...(currentRawIntelligence as Record<string, any>) })
      : {};
  const existingStageDates =
    existingRaw.leadStageDates && typeof existingRaw.leadStageDates === 'object'
      ? { ...(existingRaw.leadStageDates as Record<string, string>) }
      : {};

  if (!existingStageDates.contactedAt) {
    existingStageDates.contactedAt = nowIso;
  }
  const stageKey = `${finalStatus.toLowerCase()}At`;
  existingStageDates[stageKey] = nowIso;

  const existingAudit = Array.isArray(currentAuditLog) ? [...(currentAuditLog as any[])] : [];
  const outcomeLabel = OUTCOME_LABELS[outcome] || outcome;
  const auditEntry = {
    timestamp: nowIso,
    action: 'CALL_DISPOSITION',
    outcome,
    previousStatus: baseStatus,
    newStatus: finalStatus,
    changedBy: actorName,
    userRole: actorRole,
    note: notesSummary || outcomeLabel,
  };

  const logEntry = `Disposition [${outcomeLabel}]: ${notesSummary || 'No notes'}`;
  const enrichmentLog = [currentEnrichmentLog, logEntry].filter(Boolean).join(' · ');

  const result: {
    status: string;
    icpVerdictReason?: string;
    nextFollowUpAt?: Date | null;
    enrichmentLog: string;
    rawIntelligence: Record<string, any>;
    auditLog: any[];
  } = {
    status: finalStatus,
    enrichmentLog,
    rawIntelligence: {
      ...existingRaw,
      leadStageDates: existingStageDates,
      ...(nextFollowUpAt ? { nextFollowUpAt: nextFollowUpAt.toISOString() } : {}),
      ...(finalStatus === 'DISQUALIFIED' ? { disqualifiedReason: outcome, disqualifiedNote: notesSummary } : {}),
    },
    auditLog: [auditEntry, ...existingAudit].slice(0, 50),
  };

  if (outcome === 'NOT_ICP') {
    result.icpVerdictReason = notesSummary || 'Marked Not ICP / Residential by sales rep via call';
  } else if (outcome === 'WRONG_NUMBER') {
    result.icpVerdictReason = notesSummary || 'Wrong or inactive telephone number';
  }

  if (nextFollowUpAt) {
    result.nextFollowUpAt = nextFollowUpAt;
  }

  return result;
}
