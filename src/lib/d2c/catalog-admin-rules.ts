import { computeSellingPaise } from './pricing-engine';

export function buildVariantPriceEditPatch(input: {
  mrpPaise: number;
  discountPct: number;
  actorId: string;
  actorName: string;
}) {
  const safeMrp = Math.max(0, Math.round(input.mrpPaise));
  const safePct = Math.max(0, Math.min(90, Math.round(input.discountPct)));
  return {
    mrpPaise: safeMrp,
    discountPct: safePct,
    sellingPaise: computeSellingPaise(safeMrp, safePct),
    typedById: input.actorId,
    typedByName: input.actorName,
    typedAt: new Date(),
    checkedById: null,
    checkedByName: null,
    checkedAt: null,
    checkedMrpPaise: null,
    checkedDiscountPct: null,
  };
}

export function shouldResetVariantVerification(input: {
  existing: { mrpPaise: number | null; discountPct: number | null } | null | undefined;
  nextMrpPaise: number | null;
  nextDiscountPct: number;
}): boolean {
  if (!input.existing) return true;
  if (input.nextMrpPaise !== input.existing.mrpPaise) return true;
  if (input.nextDiscountPct !== (input.existing.discountPct ?? 0)) return true;
  return false;
}

export function validateMakerCheckerApproval(input: {
  typedById: string | null | undefined;
  actorId: string;
  actorRole: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  if (input.typedById && input.typedById === input.actorId && input.actorRole !== 'SUPER_ADMIN') {
    return {
      ok: false,
      status: 403,
      error: 'Maker-checker rule: another authorized staff member must verify a price you entered.',
    };
  }
  return { ok: true };
}

export function validateDualPersonMediaApproval(input: {
  uploadedById: string | null | undefined;
  actorId: string;
  actorRole: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  if (input.uploadedById && input.uploadedById === input.actorId && input.actorRole !== 'SUPER_ADMIN') {
    return {
      ok: false,
      status: 403,
      error: 'Dual-person approval rule: another authorized staff member must approve media you uploaded.',
    };
  }
  return { ok: true };
}

export function generateNextShadeCode(bookCode: string, existingCodes: string[]): string {
  const prefix = String(bookCode || 'SHD')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-');
  const existingSet = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  let maxNum = 0;
  for (const c of existingCodes) {
    const m = c.match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  let next = maxNum + 1;
  while (existingSet.has(`${prefix}-${String(next).padStart(2, '0')}`)) {
    next++;
  }
  return `${prefix}-${String(next).padStart(2, '0')}`;
}
