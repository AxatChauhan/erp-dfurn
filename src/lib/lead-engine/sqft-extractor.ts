/**
 * Strictly extracts explicitly stated office/facility/campus square footage.
 * Returns null if not explicitly mentioned -- never predicts or fabricates.
 */

const SQFT_PATTERN =
  /\b(\d[\d,]{2,8})\s*\+?\s*(?:sq\.?\s*ft\.?|sqft|square\s+feet)\b(?:\s+(?:of\s+)?([a-z\s]{0,35}))?/gi;

const PREMISES_CONTEXT_RE =
  /\b(office|premises|facility|workspace|workspaces|campus|plant|factory|center|centre|studio|area|floor|building|complex|warehouse|unit|space|headquarters|hq|built[\s-]?up|carpet|super)\b/i;

const NON_PREMISES_CONTEXT_RE =
  /\b(desk|table|cabin|chair|locker|workstation\s+pod|conference\s+table)\b/i;

export function extractVerifiedOfficeSqFt(text?: string | null): number | null {
  if (!text) return null;

  let match: RegExpExecArray | null;
  SQFT_PATTERN.lastIndex = 0;

  while ((match = SQFT_PATTERN.exec(text)) !== null) {
    const rawNum = match[1].replace(/,/g, '');
    const parsed = parseInt(rawNum, 10);
    if (!Number.isFinite(parsed) || parsed < 300 || parsed > 5_000_000) {
      continue;
    }

    const start = Math.max(0, match.index - 50);
    const end = Math.min(text.length, match.index + match[0].length + 50);
    const windowText = text.slice(start, end);

    if (NON_PREMISES_CONTEXT_RE.test(windowText) && !PREMISES_CONTEXT_RE.test(windowText)) {
      continue;
    }

    if (PREMISES_CONTEXT_RE.test(windowText) || parsed >= 500) {
      return parsed;
    }
  }

  return null;
}

export function formatOfficeSqFt(sqft?: number | null): string | null {
  if (typeof sqft !== 'number' || !Number.isFinite(sqft) || sqft <= 0) {
    return null;
  }
  return `${sqft.toLocaleString('en-IN')} sq.ft`;
}
