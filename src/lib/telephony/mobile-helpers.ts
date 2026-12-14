export function isSyntheticPhoneLeadId(leadId: string | null | undefined): boolean {
  if (!leadId) return false;
  return leadId.trim().toUpperCase().startsWith('PHONE-');
}

export function extractPhoneLast10(rawPhone: string | null | undefined): string {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export interface NormalizedSiteChecklist {
  liftAvailable: boolean;
  loadingBayAccess: boolean;
  powerReady: boolean;
  floorPlanAvailable: boolean;
}

export function normalizeSiteChecklistInput(body: Record<string, any>): NormalizedSiteChecklist {
  const src =
    (body.siteChecklist && typeof body.siteChecklist === 'object' ? body.siteChecklist : null) ||
    (body.checklist && typeof body.checklist === 'object' ? body.checklist : null) ||
    body;

  return {
    liftAvailable: src.liftAvailable !== undefined ? Boolean(src.liftAvailable) : Boolean(body.liftAvailable ?? true),
    loadingBayAccess:
      src.loadingBayAccess !== undefined ? Boolean(src.loadingBayAccess) : Boolean(body.loadingBayAccess ?? true),
    powerReady: src.powerReady !== undefined ? Boolean(src.powerReady) : Boolean(body.powerReady ?? false),
    floorPlanAvailable:
      src.floorPlanAvailable !== undefined ? Boolean(src.floorPlanAvailable) : Boolean(body.floorPlanAvailable ?? false),
  };
}
