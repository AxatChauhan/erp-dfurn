import crypto from 'crypto';

const DEFAULT_RETENTION_DAYS = 180;

/**
 * Normalizes a company name into a canonical lookup key for suppression matching.
 */
export function normalizeCompanySuppressionKey(name?: string | null): string | null {
  if (!name) return null;
  const cleaned = name
    .toLowerCase()
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|co\.?|and|ahmedabad|gujarat)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
  return cleaned.length >= 2 ? cleaned : null;
}

/**
 * Produces a deterministic SHA-256 hash of a phone number (last 10 digits)
 * so opted-out / erased phone numbers are never re-scraped without storing raw PII.
 */
export function hashPhoneForSuppression(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length < 7) return null;
  const canonical = digits.length >= 10 ? digits.slice(-10) : digits;
  const pepper = process.env.DNC_HASH_PEPPER || 'dfurn-dpdp-suppression-v1';
  return crypto.createHash('sha256').update(`${pepper}:${canonical}`).digest('hex');
}

/**
 * Returns true if a phone number carries a non-Indian international calling prefix (+1, +44, etc.).
 */
export function isForeignPersonalPhone(rawPhone?: string | null): boolean {
  if (!rawPhone) return false;
  const trimmed = rawPhone.trim();
  if (!trimmed.startsWith('+') && !trimmed.startsWith('00')) return false;
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    return !digits.startsWith('91') && digits.length >= 8;
  }
  return !digits.startsWith('0091') && digits.length >= 10;
}

/**
 * Masks accidental PAN, Aadhaar, or 16-digit card numbers inside call transcripts
 * while preserving normal Indian phone numbers and commercial speech.
 */
export function redactSensitiveTranscriptText(text: string): string {
  if (!text) return text;
  return text
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]')
    .replace(/\b(?:\d{4}[\s-]?){3}\d{4}\b/g, '[REDACTED_CARD]')
    .replace(/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, '[REDACTED_AADHAAR]')
    .replace(/(?<!\+)\b(?!91[6-9]\d{9}\b)\d{12}\b/g, '[REDACTED_ID]');
}

/**
 * Computes default DPDP retention expiration timestamp (180 days from collection).
 */
export function defaultLeadRetentionDate(fromDate = new Date()): Date {
  return new Date(fromDate.getTime() + DEFAULT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Zero-cost local DND / suppression check hook (can be backed by DncSuppression rows).
 */
export async function checkTraiDndStatus(
  _rawPhone: string
): Promise<{ isDnd: boolean; source: string }> {
  return { isDnd: false, source: 'LOCAL_SUPPRESSION_ONLY' };
}
