import {
  LEAD_STATUS_TABS,
  VALID_LEAD_STATUSES,
  canConvertToEnquiry,
  canTransitionLeadStatus,
  getLeadContactChannels,
  isLeadAnalystRole,
  isManagerOrAdminRole,
  normalizeSiteVisitProducts,
  normalizeSiteVisitMeasurements,
  type NormalizedSiteVisitProduct,
  type NormalizedSiteVisitMeasurement,
} from '@/lib/lead-engine/lead-rules';

export {
  LEAD_STATUS_TABS,
  VALID_LEAD_STATUSES,
  canConvertToEnquiry,
  canTransitionLeadStatus,
  getLeadContactChannels,
  isLeadAnalystRole,
  isManagerOrAdminRole,
  normalizeSiteVisitProducts,
  normalizeSiteVisitMeasurements,
  type NormalizedSiteVisitProduct,
  type NormalizedSiteVisitMeasurement,
};

import { formatOfficeSqFt } from '@/lib/lead-engine/sqft-extractor';

export { formatOfficeSqFt };

export interface LeadAuditEntry {
  step?: string;
  action?: string;
  timestamp?: string;
  verdict?: 'PASS' | 'FLAG' | 'INFO';
  details?: string;
  note?: string;
  previousStatus?: string;
  newStatus?: string;
  changedBy?: string;
  userRole?: string;
}

export interface LeadCallSession {
  id: string;
  sessionCode: string;
  phoneNumber: string;
  status: string;
  dispatchedAt: string | Date;
  connectedAt?: string | Date | null;
  endedAt?: string | Date | null;
  durationSeconds: number;
  durationFormatted?: string | null;
  outcome?: string | null;
  quickNotes?: string | null;
  recordingUrl?: string | null;
  recordingDuration?: number | null;
  transcription?: string | null;
  aiSummary?: string | null;
  detectedOutcome?: string | null;
  aiDispositionReady?: boolean;
  createdAt: string | Date;
  rep?: {
    id: string;
    name: string;
    employeeCode: string;
  } | null;
}

export interface LeadOutreachLog {
  id: string;
  channel: string;
  recipientPhone: string;
  messageContent: string;
  templateType?: string | null;
  dispatchedAt: string | Date;
  status: string;
  rep?: {
    id: string;
    name: string;
    employeeCode: string;
  } | null;
}

export interface LeadSiteVisitPhoto {
  id: string;
  url: string;
  category?: string | null;
  originalName?: string | null;
  caption?: string | null;
  uploadedByName?: string | null;
  createdAt: string | Date;
}

export interface LeadSiteVisit {
  id: string;
  visitCode: string;
  status: string;
  scheduledAt: string | Date;
  checkedInAt?: string | Date | null;
  checkedOutAt?: string | Date | null;
  checkInAddress?: string | null;
  isGeofenceVerified?: boolean;
  propertyType?: string | null;
  siteReadiness?: string | null;
  metContactName?: string | null;
  metContactRole?: string | null;
  metContactPhone?: string | null;
  visitNotes?: string | null;
  nextAction?: string | null;
  nextFollowUpAt?: string | Date | null;
  liftAvailable?: boolean;
  loadingBayAccess?: boolean;
  powerReady?: boolean;
  floorPlanAvailable?: boolean;
  productRequirements?: any[];
  measurements?: any[];
  rep?: {
    id: string;
    name: string;
    employeeCode: string;
  } | null;
  photos?: LeadSiteVisitPhoto[];
}

export interface LeadItem {
  id: string;
  leadCode: string;
  companyName: string;
  category: string;
  segment?: string;
  scaleSummary?: string | null;
  officeSqFt?: number | null;
  employeeCount?: string | null;
  notableProjects?: string[];
  businessOverview?: string | null;
  aiStatus?: string;
  auditLog?: LeadAuditEntry[] | any;
  bossPriority?: string;
  bossNotes?: string | null;
  isStarredByBoss?: boolean;
  contactPerson?: string | null;
  phone?: string | null;
  whatsappPhone?: string | null;
  email?: string | null;
  website?: string | null;
  mapsUrl?: string | null;
  address?: string | null;
  city: string;
  commercialFit: string;
  qualityScore: number;
  leadTier: string;
  status: string;
  doNotCall?: boolean;
  doNotCallReason?: string | null;
  doNotCallAt?: string | Date | null;
  erasedAt?: string | Date | null;
  icpVerdictReason?: string | null;
  primaryDecisionMaker?: {
    name?: string;
    legalName?: string | null;
    title?: string;
    din?: string | null;
    phone?: string | null;
    isDirectVerified?: boolean;
    badgeLabel?: string;
  } | any;
  rawIntelligence?: any;
  commercialKeywords?: string[];
  socialLinks?: Record<string, any> | any;
  enrichmentLog?: string | null;
  nextFollowUpAt?: string | Date | null;
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    employeeCode: string;
    designation: string;
  } | null;
  convertedEnquiryId?: string | null;
  convertedEnquiry?: {
    id: string;
    enquiryNumber: string;
    stage: string;
  } | null;
  _count?: {
    callSessions: number;
    outreachLogs?: number;
    siteVisits: number;
  };
  callSessions?: LeadCallSession[];
  outreachLogs?: LeadOutreachLog[];
  siteVisits?: LeadSiteVisit[];
  createdAt: string | Date;
}

export interface ActiveJob {
  id: string;
  batchName?: string | null;
  category: string;
  zone: string;
  query: string;
  targetLimit: number;
  status: string;
  progress: number;
  statusMessage?: string | null;
  commercialCount: number;
  totalDiscovered: number;
  discardedCount?: number;
}

export interface LeadBatchSummary {
  id: string;
  batchName?: string | null;
  displayName: string;
  category: string;
  zone: string;
  query: string;
  targetLimit: number;
  status: string;
  progress: number;
  totalDiscovered: number;
  commercialCount: number;
  leadCount: number;
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    employeeCode: string;
  } | null;
  createdAt: string | Date;
  completedAt?: string | Date | null;
  isVirtual?: boolean;
}

export interface LeadBatchViewState {
  currentBatch: LeadBatchSummary | null;
  batches: LeadBatchSummary[];
  totalBatches: number;
  batchIndex: number;
  batchStatusTallies: Record<string, number>;
}

export interface SalespersonOption {
  id: string;
  name: string;
  employeeCode: string;
  designation?: string | null;
}

export interface LeadKpiSummary {
  totalLeads: number;
  highTierCount: number;
  corpItCount: number;
  bossPriorityCount: number;
  pendingAiAuditCount: number;
  aiOptimizedCount: number;
}

export interface LeadPaginationState {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}

export interface PhoneNumberOption {
  number: string;
  label: string;
  type: string;
  source?: string;
  isVerifiedDirect?: boolean;
}

export function decodeHtmlEntities(str?: string | null): string {
  if (!str) return '';
  return str
    .replace(/&#x2B;/gi, '+')
    .replace(/&#43;/g, '+')
    .replace(/%2B/gi, '+')
    .replace(/%20/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCharCode(parseInt(dec, 10));
      } catch {
        return _;
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCharCode(parseInt(hex, 16));
      } catch {
        return _;
      }
    })
    .trim();
}

export function formatPhoneForDisplay(raw?: string | null, type?: string): string {
  if (!raw) return '';
  const decoded = decodeHtmlEntities(raw);
  const trimmed = decoded.trim();
  const digits = trimmed.replace(/\D/g, '');

  if (
    type === 'LANDLINE' ||
    trimmed.startsWith('079') ||
    trimmed.startsWith('+91 79') ||
    trimmed.startsWith('+91079') ||
    trimmed.startsWith('+91-79') ||
    (digits.startsWith('079') && digits.length === 11) ||
    (digits.startsWith('9179') && digits.length === 12 && ['2', '3', '4', '5', '6'].includes(digits[4])) ||
    (digits.startsWith('79') && digits.length === 10 && ['2', '3', '4', '5', '6'].includes(digits[2]))
  ) {
    const localPart = digits.startsWith('9179')
      ? digits.slice(4)
      : digits.startsWith('079')
      ? digits.slice(3)
      : digits.startsWith('79')
      ? digits.slice(2)
      : digits;
    return '079 ' + localPart;
  }

  const stdMatch = trimmed.match(/^(?:\+?91[\s-]?)?(0(?:261|265|281|278|288|22|11|80|20|40))[\s-]?(\d{6,8})$/);
  if (stdMatch) {
    return stdMatch[1] + ' ' + stdMatch[2];
  }

  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return '+91 ' + digits;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return '+91 ' + digits.slice(1);
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return '+91 ' + digits.slice(2);
  }

  return trimmed;
}

export function getAllNumbersForLead(lead: LeadItem): PhoneNumberOption[] {
  const results: PhoneNumberOption[] = [];
  const seenDigits = new Set<string>();

  const pushUnique = (raw: string | null | undefined, label: string, type = 'MOBILE', source?: string, isVerifiedDirect?: boolean) => {
    const clean = decodeHtmlEntities(raw);
    if (!clean) return;
    const digits = clean.replace(/\D/g, '').slice(-10);
    if (!digits || digits.length < 7 || seenDigits.has(digits)) return;
    seenDigits.add(digits);
    results.push({ number: clean, label, type, source, isVerifiedDirect });
  };

  if (lead.primaryDecisionMaker?.phone) {
    pushUnique(
      lead.primaryDecisionMaker.phone,
      `${lead.primaryDecisionMaker.name || 'Decision Maker'} (Direct)`,
      'MOBILE',
      'PDM',
      Boolean(lead.primaryDecisionMaker.isDirectVerified)
    );
  }

  if (lead.phone) {
    pushUnique(lead.phone, 'Primary Phone', 'MOBILE', 'Primary', true);
  }

  if (lead.whatsappPhone) {
    pushUnique(lead.whatsappPhone, 'WhatsApp Business', 'WHATSAPP', 'WhatsApp', true);
  }

  const labeledList = [
    ...(Array.isArray(lead.socialLinks?.allLabeledPhones) ? lead.socialLinks.allLabeledPhones : []),
    ...(Array.isArray(lead.socialLinks?.labeledPhones) ? lead.socialLinks.labeledPhones : []),
  ];

  for (const item of labeledList) {
    pushUnique(item?.number, item?.label || 'Office / Alternate', item?.type || 'OFFICE', item?.source, item?.isVerifiedDirect);
  }

  return results;
}

export function getWhatsAppHref(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const target = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${target}`;
}

export function formatShortDate(value?: string | Date | null): string {
  if (!value) return '–';
  try {
    return new Date(value).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '–';
  }
}

export function formatDateTimeIST(value?: string | Date | null): string {
  if (!value) return '–';
  try {
    return new Date(value).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '–';
  }
}

export const STATUS_BADGE_MAP: Record<string, { label: string; bg: string; color: string; border: string }> = {
  NEW: { label: 'Dial Queue', bg: '#F4F1EC', color: '#333333', border: '#DCD5C4' },
  CONTACTED: { label: 'Contacted', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  INTERESTED: { label: 'Interested', bg: '#ECFDF5', color: '#15803D', border: '#BBF7D0' },
  FOLLOW_UP: { label: 'Follow-Up', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
  QUALIFIED: { label: 'Qualified', bg: '#F0FDF4', color: '#166534', border: '#86EFAC' },
  CONVERTED: { label: 'Converted', bg: '#FFF7ED', color: '#C2410C', border: '#FDBA74' },
  DISQUALIFIED: { label: 'Disqualified', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' },
};

export function getStatusBadge(status?: string | null) {
  const key = status || 'NEW';
  return STATUS_BADGE_MAP[key] || { label: key, bg: '#F4F1EC', color: '#333333', border: '#DCD5C4' };
}

export const CALL_OUTCOME_LABELS: Record<string, string> = {
  INTERESTED_CATALOG: 'Interested · Send Catalog',
  QUOTE_REQUESTED: 'Quote Requested',
  FOLLOW_UP: 'Follow Up Needed',
  GATEKEEPER: 'Gatekeeper / Re-route',
  BUSY_CALLBACK: 'Busy / Call Later',
  NOT_ICP: 'Not a Fit / Wrong #',
  NO_ANSWER: 'No Answer',
  COMPLETED: 'Completed',
  ENDED: 'Ended',
  DISPATCHED: 'Dialed',
  IN_PROGRESS: 'In Progress',
};

export function formatCallOutcomeLabel(outcome?: string | null): string {
  if (!outcome) return 'Call Logged';
  const key = String(outcome).trim().toUpperCase();
  if (CALL_OUTCOME_LABELS[key]) return CALL_OUTCOME_LABELS[key];
  return String(outcome)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface LeadJourneyStep {
  key: string;
  label: string;
  completed: boolean;
  dateLabel: string;
}

export function buildLeadJourneySteps(lead: LeadItem): LeadJourneyStep[] {
  const stageDates = (lead.rawIntelligence?.leadStageDates || {}) as Record<string, string | undefined>;
  const contactChannels = getLeadContactChannels(lead);
  const status = lead.status || 'NEW';

  const contactedDone =
    Boolean(stageDates.contactedAt) ||
    contactChannels.viaCall ||
    contactChannels.viaText ||
    ['CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'QUALIFIED', 'CONVERTED'].includes(status);

  const contactedDate = stageDates.contactedAt
    ? formatShortDate(stageDates.contactedAt)
    : contactChannels.viaCall
    ? formatShortDate(lead.callSessions?.[0]?.createdAt)
    : contactChannels.viaText
    ? formatShortDate(lead.outreachLogs?.[0]?.dispatchedAt)
    : '–';

  const contactedDateLabel =
    contactedDone && contactChannels.mode !== 'NONE' && contactChannels.mode !== 'MANUAL'
      ? `${contactChannels.label} · ${contactedDate === '–' ? 'Logged' : contactedDate}`
      : contactedDate;

  const interestedDone =
    Boolean(stageDates.interestedAt || stageDates.qualifiedAt) ||
    ['INTERESTED', 'QUALIFIED', 'CONVERTED'].includes(status);

  const convertedDone = Boolean(lead.convertedEnquiry || stageDates.convertedAt || status === 'CONVERTED');

  return [
    {
      key: 'DISCOVERED',
      label: 'Discovered',
      completed: true,
      dateLabel: formatShortDate(lead.createdAt),
    },
    {
      key: 'ASSIGNED',
      label: 'Assigned',
      completed: Boolean(lead.assignedTo),
      dateLabel: lead.assignedTo ? formatShortDate(stageDates.assignedAt || lead.createdAt) : '–',
    },
    {
      key: 'CONTACTED',
      label: 'Contacted',
      completed: contactedDone,
      dateLabel: contactedDateLabel,
    },
    {
      key: 'INTERESTED',
      label: 'Interested / Qualified',
      completed: interestedDone,
      dateLabel: formatShortDate(stageDates.interestedAt || stageDates.qualifiedAt),
    },
    {
      key: 'CONVERTED',
      label: 'Converted',
      completed: convertedDone,
      dateLabel: lead.convertedEnquiry
        ? lead.convertedEnquiry.enquiryNumber
        : formatShortDate(stageDates.convertedAt),
    },
  ];
}
