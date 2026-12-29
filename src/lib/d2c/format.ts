/**
 * Format an integer paise amount as whole Indian Rupees (e.g. "₹12,345"),
 * or "–" when null, undefined, or non-finite.
 */
export function formatRupeesFromPaise(paise: number | null | undefined): string {
  if (paise == null || !Number.isFinite(paise)) return '–';
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
}
