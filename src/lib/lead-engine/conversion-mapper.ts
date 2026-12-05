import {
  normalizeSiteVisitMeasurements,
  normalizeSiteVisitProducts,
} from './lead-rules';

export interface LeadConversionTransferPayload {
  clientPhones: string[];
  clientPhoneDetails: Array<{ label: string; number: string; type: string }>;
  clientEmails: string[];
  clientAddresses: Array<{ label: string; address: string; city: string; state: string; country: string }>;
  clientTaxId: string | null;
  clientCompanyName: string;
  enquiryItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
    expectedDimensions: string | null;
    materialPreference: string | null;
    clientComment: string | null;
    comment: string | null;
    refType: string | null;
    refId: string | null;
  }>;
  inferredCategoryId: string | null;
  opportunityValue: number | null;
  propertyType: string;
  nextFollowUp: Date | null;
  brief: string;
  notes: string;
  communicationLogs: Array<{
    stage: string;
    date: string;
    mode: string;
    description: string;
    comment: string | null;
    loggedByName: string;
  }>;
}

export function buildLeadToEnquiryTransfer(params: {
  lead: any;
  siteVisits: any[];
  callSessions: any[];
  masterById: Map<string, any>;
  masterByCode: Map<string, any>;
  fallbackCategoryId: string | null;
  convertedByName: string;
}): LeadConversionTransferPayload {
  const { lead, siteVisits, callSessions, masterById, masterByCode, fallbackCategoryId, convertedByName } = params;

  const phoneSeen = new Set<string>();
  const clientPhones: string[] = [];
  const clientPhoneDetails: Array<{ label: string; number: string; type: string }> = [];

  const pushPhone = (raw: any, label: string, type = 'MOBILE') => {
    if (!raw || typeof raw !== 'string') return;
    const cleaned = raw.trim();
    const digits = cleaned.replace(/\D/g, '').slice(-10);
    if (!digits || digits.length < 7 || phoneSeen.has(digits)) return;
    phoneSeen.add(digits);
    clientPhones.push(cleaned);
    clientPhoneDetails.push({ label, number: cleaned, type });
  };

  pushPhone(
    lead.primaryDecisionMaker?.phone,
    `${lead.primaryDecisionMaker?.name || 'Decision Maker'} (Direct)`,
    'MOBILE'
  );
  pushPhone(lead.phone, 'Primary Phone', 'MOBILE');
  pushPhone(lead.whatsappPhone, 'WhatsApp Business', 'WHATSAPP');
  const labeledPhones = [
    ...(Array.isArray(lead.socialLinks?.allLabeledPhones) ? lead.socialLinks.allLabeledPhones : []),
    ...(Array.isArray(lead.socialLinks?.labeledPhones) ? lead.socialLinks.labeledPhones : []),
  ];
  for (const p of labeledPhones) {
    pushPhone(p?.number, p?.label || 'Office / Alternate', p?.type || 'OFFICE');
  }

  const emailSeen = new Set<string>();
  const clientEmails: string[] = [];
  const pushEmail = (raw: any) => {
    if (!raw || typeof raw !== 'string') return;
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned.includes('@') || emailSeen.has(cleaned)) return;
    emailSeen.add(cleaned);
    clientEmails.push(raw.trim());
  };
  pushEmail(lead.email);
  const labeledEmails = [
    ...(Array.isArray(lead.socialLinks?.allEmails) ? lead.socialLinks.allEmails : []),
    ...(Array.isArray(lead.socialLinks?.labeledEmails) ? lead.socialLinks.labeledEmails : []),
  ];
  for (const e of labeledEmails) {
    pushEmail(e?.email);
  }

  const clientAddresses: Array<{ label: string; address: string; city: string; state: string; country: string }> = [];
  if (lead.address || lead.city) {
    clientAddresses.push({
      label: 'Office',
      address: lead.address || lead.city || 'Ahmedabad',
      city: lead.city || 'Ahmedabad',
      state: 'Gujarat',
      country: 'India',
    });
  }
  const clientTaxId: string | null =
    lead.socialLinks?.gstinIntel?.gstin || lead.socialLinks?.gstin || null;
  const clientCompanyName: string =
    lead.socialLinks?.mcaIntel?.legalEntityName || lead.socialLinks?.legalEntityName || lead.companyName;

  const enquiryItems: LeadConversionTransferPayload['enquiryItems'] = [];
  let inferredCategoryId: string | null = null;
  const productSummaryParts: string[] = [];

  for (const visit of siteVisits) {
    const products = normalizeSiteVisitProducts(visit.productRequirements);
    for (const prod of products) {
      const master =
        (prod.productId && masterById.get(prod.productId)) ||
        (prod.productCode && masterByCode.get(prod.productCode)) ||
        null;

      if (!inferredCategoryId && master?.categoryId) {
        inferredCategoryId = master.categoryId;
      }

      const unitPrice = Number(master?.baseSellingRate || 0);
      const total = unitPrice * prod.quantity;
      const dimensions = prod.dimensionsLabel || master?.nakedDimensions || null;
      const code = prod.productCode || master?.code || null;
      const commentParts = [
        code ? `SKU: ${code}` : null,
        visit.visitCode ? `Visit: ${visit.visitCode}` : null,
        prod.notes,
      ].filter(Boolean);
      const commentText = commentParts.length > 0 ? commentParts.join(' · ') : null;

      enquiryItems.push({
        description: master?.name || prod.productName,
        quantity: prod.quantity,
        unitPrice,
        total,
        expectedDimensions: dimensions,
        materialPreference: null,
        clientComment: commentText,
        comment: commentText,
        refType: master ? 'MasterProduct' : prod.productId ? 'MasterProduct' : null,
        refId: master?.id || prod.productId || null,
      });

      productSummaryParts.push(
        `${master?.name || prod.productName}${code ? ` (${code})` : ''} × ${prod.quantity}${dimensions ? ` [${dimensions}]` : ''}`
      );
    }

    const measurements = normalizeSiteVisitMeasurements(visit.measurements);
    for (const m of measurements) {
      const commentText = m.notes || `Measured during site visit ${visit.visitCode || ''}`.trim();
      enquiryItems.push({
        description: `${m.areaName} Measurement`,
        quantity: m.quantity,
        unitPrice: 0,
        total: 0,
        expectedDimensions: m.dimensionsLabel,
        materialPreference: null,
        clientComment: commentText,
        comment: commentText,
        refType: null,
        refId: null,
      });
    }
  }

  if (!inferredCategoryId) {
    inferredCategoryId = fallbackCategoryId;
  }

  const totalItemsValue = enquiryItems.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const opportunityValue = totalItemsValue > 0 ? totalItemsValue : null;

  const latestVisit = siteVisits[0] || null;
  const propertyType = latestVisit?.propertyType || 'Commercial Office';
  const nextFollowUp =
    lead.nextFollowUpAt
      ? new Date(lead.nextFollowUpAt)
      : latestVisit?.nextFollowUpAt
      ? new Date(latestVisit.nextFollowUpAt)
      : null;

  const briefSegments = [
    `Converted from Lead (${lead.leadCode}) · Category: ${lead.category} · Score: ${lead.qualityScore}/100 (Tier ${lead.leadTier})`,
    lead.businessOverview || lead.icpVerdictReason || null,
    lead.scaleSummary ? `Scale: ${lead.scaleSummary}` : null,
    productSummaryParts.length > 0 ? `Scoped Products: ${productSummaryParts.join('; ')}` : null,
    latestVisit
      ? `Site Visit (${latestVisit.visitCode}): Readiness ${latestVisit.siteReadiness || '–'} · Lift: ${latestVisit.liftAvailable ? 'Yes' : 'No'}, Loading Bay: ${latestVisit.loadingBayAccess ? 'Yes' : 'No'}, Power: ${latestVisit.powerReady ? 'Ready' : 'Pending'}, Floor Plan: ${latestVisit.floorPlanAvailable ? 'Yes' : 'No'}`
      : null,
  ].filter(Boolean);

  const brief = briefSegments.join('\n');

  const pdm = lead.primaryDecisionMaker;
  const noteLines = [
    lead.contactPerson ? `Primary Contact: ${lead.contactPerson}` : null,
    pdm?.name ? `Decision Maker: ${pdm.name}${pdm.title ? ` (${pdm.title})` : ''}${pdm.din ? ` · DIN: ${pdm.din}` : ''}` : null,
    clientPhones.length > 0 ? `Phones: ${clientPhones.join(', ')}` : null,
    clientEmails.length > 0 ? `Emails: ${clientEmails.join(', ')}` : null,
    lead.address || lead.city ? `Address: ${lead.address || lead.city}` : null,
    clientTaxId ? `GSTIN: ${clientTaxId}` : null,
    lead.bossNotes ? `Manager Directive: ${lead.bossNotes}` : null,
    latestVisit?.metContactName
      ? `Site Visit Met: ${latestVisit.metContactName}${latestVisit.metContactPhone ? ` (${latestVisit.metContactPhone})` : ''}`
      : null,
    latestVisit?.visitNotes ? `Site Visit Notes: ${latestVisit.visitNotes}` : null,
  ].filter(Boolean);

  const notes = noteLines.join('\n');

  const todayStr = new Date().toISOString().split('T')[0];
  const communicationLogs: LeadConversionTransferPayload['communicationLogs'] = [
    {
      stage: 'Enquiry',
      date: todayStr,
      mode: latestVisit ? 'Site Visit' : 'Call',
      description: `Converted from Lead ${lead.leadCode}${productSummaryParts.length > 0 ? ` · Products: ${productSummaryParts.join(', ')}` : ''}`,
      comment: latestVisit?.visitNotes || `Converted by ${convertedByName}`,
      loggedByName: convertedByName,
    },
  ];

  const auditEntries = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
  for (const entry of auditEntries.slice(0, 15)) {
    if (entry?.action === 'CALLER_NOTE' && entry?.note) {
      communicationLogs.push({
        stage: 'Enquiry',
        date: entry.timestamp ? String(entry.timestamp).slice(0, 10) : todayStr,
        mode: 'Note',
        description: String(entry.note),
        comment: 'Lead account note',
        loggedByName: entry.changedBy || convertedByName,
      });
    }
  }

  for (const cs of callSessions.slice(0, 15)) {
    const summaryBits = [
      cs.outcome || cs.detectedOutcome || cs.status,
      cs.durationFormatted ? `Duration: ${cs.durationFormatted}` : cs.durationSeconds ? `${cs.durationSeconds}s` : null,
      cs.aiSummary || cs.quickNotes || null,
    ].filter(Boolean);
    communicationLogs.push({
      stage: 'Enquiry',
      date: cs.createdAt ? new Date(cs.createdAt).toISOString().slice(0, 10) : todayStr,
      mode: 'Call',
      description: summaryBits.join(' · '),
      comment: cs.transcription ? String(cs.transcription).slice(0, 800) : null,
      loggedByName: cs.rep?.name || convertedByName,
    });
  }

  return {
    clientPhones,
    clientPhoneDetails,
    clientEmails,
    clientAddresses,
    clientTaxId,
    clientCompanyName,
    enquiryItems,
    inferredCategoryId,
    opportunityValue,
    propertyType,
    nextFollowUp,
    brief,
    notes,
    communicationLogs,
  };
}
