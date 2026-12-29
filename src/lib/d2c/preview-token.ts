import crypto from 'node:crypto';

function getPreviewSecret(): string {
  const configured =
    process.env.D2C_CUSTOMER_SESSION_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET or D2C_CUSTOMER_SESSION_SECRET is required in production.');
  }
  return 'dfurn-d2c-dev-preview-secret';
}

export function signD2cPreviewToken(slug: string, ttlHours = 24): string {
  const exp = Math.floor(Date.now() / 1000) + ttlHours * 3600;
  const payload = Buffer.from(JSON.stringify({ slug, exp }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getPreviewSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyD2cPreviewToken(token: string): { slug: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', getPreviewSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      slug?: string;
      exp?: number;
    };
    if (!parsed.slug || typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { slug: parsed.slug };
  } catch {
    return null;
  }
}
