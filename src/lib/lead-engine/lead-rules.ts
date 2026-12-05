export const VALID_LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'QUALIFIED',
  'CONVERTED',
  'DISQUALIFIED',
] as const;

export const LEAD_STATUS_TABS = [
  { key: 'ALL', label: 'All Leads' },
  { key: 'NEW', label: 'Dial Queue' },
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'FOLLOW_UP', label: 'Follow-Up' },
  { key: 'QUALIFIED', label: 'Qualified' },
  { key: 'CONVERTED', label: 'Converted' },
  { key: 'DISQUALIFIED', label: 'Disqualified' },
] as const;

export function isManagerOrAdminRole(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'MANAGER';
}

export function isLeadAnalystRole(role?: string | null): boolean {
  return Boolean(role && role.startsWith('LEAD_ANALYST'));
}

export interface LeadConversionCandidate {
  status?: string | null;
  convertedEnquiryId?: string | null;
  convertedEnquiry?: { id: string } | null;
  rawIntelligence?: any;
  callSessions?: Array<unknown>;
  _count?: { callSessions?: number };
  auditLog?: any;
}

/**
 * Enforces the commercial rule: a lead can ONLY be converted to an Enquiry
 * after it has been contacted AND is in INTERESTED (or QUALIFIED) state.
 */
export function canConvertToEnquiry(lead: LeadConversionCandidate): {
  allowed: boolean;
  reason?: string;
} {
  if (lead.convertedEnquiryId || lead.convertedEnquiry) {
    return { allowed: false, reason: 'Lead is already converted to an Enquiry.' };
  }

  const status = lead.status || 'NEW';
  if (status !== 'INTERESTED' && status !== 'QUALIFIED') {
    return {
      allowed: false,
      reason: 'Contact the lead and mark Interested before converting to Enquiry.',
    };
  }

  const stageDates =
    lead.rawIntelligence && typeof lead.rawIntelligence === 'object'
      ? (lead.rawIntelligence as Record<string, any>).leadStageDates
      : null;

  const hasContactedTimestamp = Boolean(stageDates?.contactedAt);
  const hasCallSession =
    (Array.isArray(lead.callSessions) && lead.callSessions.length > 0) ||
    ((lead._count?.callSessions ?? 0) > 0);
  const hasContactedAudit =
    Array.isArray(lead.auditLog) &&
    lead.auditLog.some(
      (entry: any) =>
        entry?.newStatus === 'CONTACTED' ||
        entry?.previousStatus === 'CONTACTED' ||
        entry?.action === 'CALL_DISPOSITION'
    );

  if (!hasContactedTimestamp && !hasCallSession && !hasContactedAudit) {
    return {
      allowed: false,
      reason: 'Lead must be contacted first before converting to Enquiry.',
    };
  }

  return { allowed: true };
}
