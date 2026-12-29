import crypto from 'node:crypto';

export const D2C_CUSTOMER_SESSION_COOKIE = 'df_d2c_session';
export const D2C_ORDER_ACCESS_COOKIE = 'df_d2c_order_access';

function resolveOtpSecretKey(): string {
  const configured =
    process.env.D2C_CUSTOMER_SESSION_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'D2C_CUSTOMER_SESSION_SECRET or SESSION_SECRET environment variable is required in production.'
    );
  }
  return 'dfurn-d2c-dev-session-secret-change-in-prod';
}

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const ORDER_ACCESS_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export interface D2cCustomerSessionPayload {
  customerId: string;
  mobile: string;
  sessionKey: string;
  exp: number;
}

export function normalizeIndianMobile(raw: string): string | null {
  const digits = String(raw || '').replace(/\D/g, '');
  const ten = digits.length >= 10 ? digits.slice(-10) : '';
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}

export function signCustomerSessionToken(input: {
  customerId: string;
  mobile: string;
  sessionKey: string;
  ttlSeconds?: number;
}): string {
  const payload: D2cCustomerSessionPayload = {
    customerId: input.customerId,
    mobile: input.mobile,
    sessionKey: input.sessionKey,
    exp: Math.floor(Date.now() / 1000) + (input.ttlSeconds ?? SESSION_TTL_SECONDS),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', resolveOtpSecretKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCustomerSessionToken(token: string | undefined | null): D2cCustomerSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', resolveOtpSecretKey())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as D2cCustomerSessionPayload;
    if (
      !parsed?.customerId ||
      !parsed?.mobile ||
      !parsed?.sessionKey ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isSessionKeyCurrent(
  payload: D2cCustomerSessionPayload | null,
  dbSessionKey: string | null | undefined
): boolean {
  if (!payload || !dbSessionKey) return false;
  const a = Buffer.from(payload.sessionKey);
  const b = Buffer.from(dbSessionKey);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hashOtp(mobile: string, otp: string): string {
  return crypto
    .createHmac('sha256', resolveOtpSecretKey())
    .update(`${mobile}:${otp.trim()}`)
    .digest('hex');
}

export function verifyOtpHash(mobile: string, otp: string, expectedHash: string): boolean {
  const actual = hashOtp(mobile, otp);
  const a = Buffer.from(actual, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function evaluateOtpSendEligibility(params: {
  recentHourCount: number;
  lastSentMs: number | null;
  nowMs?: number;
}): { allowed: boolean; reason?: string; retryAfterSec?: number } {
  const now = params.nowMs ?? Date.now();
  if (params.lastSentMs && now - params.lastSentMs < 30_000) {
    const retryAfterSec = Math.ceil((30_000 - (now - params.lastSentMs)) / 1000);
    return {
      allowed: false,
      reason: `Please wait ${retryAfterSec}s before requesting another OTP.`,
      retryAfterSec,
    };
  }
  if (params.recentHourCount >= 3) {
    return {
      allowed: false,
      reason: 'OTP limit reached for this hour (max 3 per mobile per hour).',
      retryAfterSec: 900,
    };
  }
  return { allowed: true };
}

export function evaluateOtpVerifyAttempt(params: {
  attempts: number;
  expiresAtMs: number;
  nowMs?: number;
}): { allowed: boolean; reason?: string } {
  const now = params.nowMs ?? Date.now();
  if (now > params.expiresAtMs) {
    return { allowed: false, reason: 'OTP has expired. Request a new code.' };
  }
  if (params.attempts >= 5) {
    return { allowed: false, reason: 'Too many invalid attempts. Request a new OTP.' };
  }
  return { allowed: true };
}

export function canCustomerSelfCancel(
  orderStatus: string,
  placedAt: Date,
  now: Date = new Date()
): boolean {
  if (
    orderStatus !== 'awaiting_payment' &&
    orderStatus !== 'confirmed' &&
    orderStatus !== 'placed' &&
    orderStatus !== 'paid'
  ) {
    return false;
  }
  const ageMs = now.getTime() - placedAt.getTime();
  return ageMs >= 0 && ageMs <= 24 * 60 * 60 * 1000;
}

export function signOrderAccessToken(
  orderId: string,
  ttlSeconds: number = ORDER_ACCESS_TTL_SECONDS
): string {
  const payload = {
    orderId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', resolveOtpSecretKey())
    .update(`order:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOrderAccessToken(
  token: string | undefined | null,
  expectedOrderId: string
): boolean {
  if (!token || !token.includes('.') || !expectedOrderId) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', resolveOtpSecretKey())
    .update(`order:${encoded}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      orderId?: string;
      exp?: number;
    };
    if (parsed.orderId !== expectedOrderId || typeof parsed.exp !== 'number') {
      return false;
    }
    return parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function validateCheckoutMobileAuth(input: {
  sessionMobile: string | null | undefined;
  requestMobile: string | null | undefined;
}): { ok: boolean; error?: string } {
  const reqNorm = normalizeIndianMobile(String(input.requestMobile || ''));
  if (!reqNorm) {
    return { ok: false, error: 'Enter a valid 10-digit Indian mobile number.' };
  }
  const sessNorm = normalizeIndianMobile(String(input.sessionMobile || ''));
  if (!sessNorm || sessNorm !== reqNorm) {
    return {
      ok: false,
      error: 'Please verify your mobile number via OTP before placing your order.',
    };
  }
  return { ok: true };
}
