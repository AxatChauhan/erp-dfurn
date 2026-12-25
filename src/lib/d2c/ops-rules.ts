export function validateBundleSetPieces(
  pieces: Array<{ slug?: string; qty?: number }>
): { ok: true } | { ok: false; error: string } {
  if (!Array.isArray(pieces) || pieces.length < 2 || pieces.length > 6) {
    return { ok: false, error: 'A room set must include between 2 and 6 pieces.' };
  }
  for (const p of pieces) {
    if (!p.slug || !(Number(p.qty) >= 1)) {
      return { ok: false, error: 'Every piece in a set needs a valid product and quantity >= 1.' };
    }
  }
  return { ok: true };
}

export type ExpiryStatus = 'expired' | 'soon' | 'ok';

export function checkAssetExpiryStatus(
  expiryIso: string | null | undefined,
  todayIso: string
): ExpiryStatus {
  if (!expiryIso || !/^\d{4}-\d{2}-\d{2}$/.test(expiryIso)) return 'ok';
  const expMs = Date.parse(`${expiryIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const diffDays = Math.floor((expMs - todayMs) / 86_400_000);
  if (diffDays <= 0) return 'expired';
  if (diffDays <= 30) return 'soon';
  return 'ok';
}

export function isDpdpOverdue(
  dueAt: Date,
  status: string,
  now: Date = new Date()
): boolean {
  return status === 'open' && dueAt.getTime() < now.getTime();
}
