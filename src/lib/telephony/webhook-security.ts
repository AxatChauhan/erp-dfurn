import crypto from 'crypto';
import { getAuthenticatedSession, type SessionPayload } from '@/lib/auth';

function isPrivateOrMetadataIp(hostname: string): { isLoopbackOrMeta: boolean; isPrivateLan: boolean } {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('127.') ||
    host.startsWith('169.254.') ||
    host.startsWith('fe80:') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { isLoopbackOrMeta: true, isPrivateLan: false };
  }

  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) || /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) {
    return { isLoopbackOrMeta: false, isPrivateLan: true };
  }

  const m172 = host.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const secondOctet = Number(m172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return { isLoopbackOrMeta: false, isPrivateLan: true };
    }
  }

  return { isLoopbackOrMeta: false, isPrivateLan: false };
}

/**
 * Validates outbound telephony webhook URLs to prevent SSRF against localhost,
 * cloud metadata endpoints, and unauthorized private networks.
 */
export function assertSafeWebhookUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid webhook URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Blocked webhook protocol: only http and https are permitted.');
  }

  const { isLoopbackOrMeta, isPrivateLan } = isPrivateOrMetadataIp(parsed.hostname);
  if (isLoopbackOrMeta) {
    throw new Error('Blocked webhook target: loopback and metadata addresses are not permitted.');
  }

  if (isPrivateLan && process.env.ALLOW_LAN_TELEPHONY_WEBHOOK !== 'true') {
    throw new Error('Blocked webhook target: private LAN IP addresses require ALLOW_LAN_TELEPHONY_WEBHOOK=true.');
  }

  return parsed;
}

/**
 * Verifies either an authenticated ERP user session cookie OR a matching
 * TELEPHONY_DEVICE_SECRET header for background d'furn Android App sync uploads.
 */
export async function verifyTelephonyDeviceAuth(req: Request): Promise<SessionPayload | 'DEVICE' | null> {
  const session = await getAuthenticatedSession(req);
  if (session) return session;

  const expectedSecret = process.env.TELEPHONY_DEVICE_SECRET;
  if (!expectedSecret) return null;

  const headerSecret =
    req.headers.get('x-telephony-secret') ||
    (req.headers.get('authorization')?.startsWith('Bearer ')
      ? req.headers.get('authorization')!.slice(7).trim()
      : '');

  if (!headerSecret) return null;

  const a = Buffer.from(headerSecret, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length) return null;

  return crypto.timingSafeEqual(a, b) ? 'DEVICE' : null;
}
