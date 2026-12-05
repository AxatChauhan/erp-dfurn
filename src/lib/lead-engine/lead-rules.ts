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
  siteVisits?: Array<{ status?: string | null }>;
  _count?: { callSessions?: number; siteVisits?: number };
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
  const hasCompletedVisit =
    Array.isArray(lead.siteVisits) &&
    lead.siteVisits.some((v) => v?.status === 'COMPLETED');
  const hasContactedAudit =
    Array.isArray(lead.auditLog) &&
    lead.auditLog.some(
      (entry: any) =>
        entry?.newStatus === 'CONTACTED' ||
        entry?.previousStatus === 'CONTACTED' ||
        entry?.action === 'CALL_DISPOSITION'
    );

  if (!hasContactedTimestamp && !hasCallSession && !hasCompletedVisit && !hasContactedAudit) {
    return {
      allowed: false,
      reason: 'Lead must be contacted first before converting to Enquiry.',
    };
  }

  return { allowed: true };
}

export interface NormalizedSiteVisitProduct {
  productId: string | null;
  productCode: string | null;
  productName: string;
  categoryName: string | null;
  quantity: number;
  l: number | null;
  b: number | null;
  h: number | null;
  unit: string;
  dimensionsLabel: string | null;
  notes: string | null;
}

export function normalizeSiteVisitProducts(rawProducts: any): NormalizedSiteVisitProduct[] {
  if (!Array.isArray(rawProducts)) return [];
  const items: NormalizedSiteVisitProduct[] = [];

  for (const prod of rawProducts) {
    if (!prod || typeof prod !== 'object') continue;

    const rawQty = prod.quantity ?? prod.qty ?? 1;
    const quantity = Math.max(1, parseInt(String(rawQty), 10) || 1);

    const rawDims = prod.dimensions && typeof prod.dimensions === 'object' ? prod.dimensions : {};
    const lVal = rawDims.l ?? rawDims.length ?? prod.l ?? prod.length ?? null;
    const bVal = rawDims.b ?? rawDims.breadth ?? rawDims.width ?? prod.b ?? prod.breadth ?? null;
    const hVal = rawDims.h ?? rawDims.height ?? prod.h ?? prod.height ?? null;

    const l = lVal !== null && lVal !== undefined && !Number.isNaN(Number(lVal)) ? Number(lVal) : null;
    const b = bVal !== null && bVal !== undefined && !Number.isNaN(Number(bVal)) ? Number(bVal) : null;
    const h = hVal !== null && hVal !== undefined && !Number.isNaN(Number(hVal)) ? Number(hVal) : null;
    const unit = String(prod.unit || rawDims.unit || 'mm').trim() || 'mm';

    const dimensionsLabel =
      l !== null || b !== null || h !== null
        ? `L ${l ?? '–'} × B ${b ?? '–'} × H ${h ?? '–'} ${unit}`
        : null;

    const productId = (prod.productId || prod.masterProductId || prod.refId || null) as string | null;
    const productCode = (prod.productCode || prod.code || null) as string | null;
    const categoryName = (prod.categoryName || null) as string | null;
    const productName = String(
      prod.productName || prod.name || categoryName || 'Commercial Furniture Item'
    ).trim();
    const notes = (prod.notes || prod.comment || prod.clientComment || null) as string | null;

    items.push({
      productId,
      productCode,
      productName,
      categoryName,
      quantity,
      l,
      b,
      h,
      unit,
      dimensionsLabel,
      notes,
    });
  }

  return items;
}

export interface NormalizedSiteVisitMeasurement {
  areaName: string;
  l: string | number | null;
  b: string | number | null;
  h: string | number | null;
  unit: string;
  quantity: number;
  dimensionsLabel: string | null;
  notes: string | null;
}

export function normalizeSiteVisitMeasurements(rawMeasurements: any): NormalizedSiteVisitMeasurement[] {
  if (!Array.isArray(rawMeasurements)) return [];
  const rows: NormalizedSiteVisitMeasurement[] = [];

  for (const m of rawMeasurements) {
    if (!m || typeof m !== 'object') continue;
    const areaName = String(m.roomName || m.areaName || 'Site Area').trim();
    const l = m.length ?? m.l ?? null;
    const b = m.breadth ?? m.b ?? m.width ?? null;
    const h = m.height ?? m.h ?? null;
    const unit = String(m.unit || 'mm').trim() || 'mm';
    const quantity = Math.max(1, parseInt(String(m.qty ?? m.quantity ?? 1), 10) || 1);
    const hasAnyDim =
      (l !== null && l !== undefined && String(l).trim() !== '') ||
      (b !== null && b !== undefined && String(b).trim() !== '') ||
      (h !== null && h !== undefined && String(h).trim() !== '');

    const dimensionsLabel = hasAnyDim
      ? `L ${l || '–'} × B ${b || '–'} × H ${h || '–'} ${unit}`
      : null;

    rows.push({
      areaName,
      l,
      b,
      h,
      unit,
      quantity,
      dimensionsLabel,
      notes: (m.notes || null) as string | null,
    });
  }

  return rows;
}
