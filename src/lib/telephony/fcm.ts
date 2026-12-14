import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';

export interface FcmConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export function getFcmConfig(): FcmConfig {
  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const rawKey = (process.env.FIREBASE_PRIVATE_KEY || '').trim();
  const privateKey = rawKey.replace(/\\n/g, '\n');
  return { projectId, clientEmail, privateKey };
}

export function isFcmConfigured(cfg: FcmConfig = getFcmConfig()): boolean {
  return Boolean(cfg.projectId && cfg.clientEmail && cfg.privateKey.includes('PRIVATE KEY'));
}

export function buildFcmJwtAssertion(params: {
  clientEmail: string;
  privateKey: string;
  nowSeconds?: number;
}): string {
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: params.clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');

  const unsigned = `${header}.${claims}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = signer.sign(params.privateKey).toString('base64url');
  return `${unsigned}.${signature}`;
}

let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;

async function getAccessToken(cfg: FcmConfig): Promise<string | null> {
  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAtMs) {
    return cachedAccessToken.token;
  }
  const assertion = buildFcmJwtAssertion({
    clientEmail: cfg.clientEmail,
    privateKey: cfg.privateKey,
  });

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const json = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
  if (!json?.access_token) return null;

  const ttlMs = Math.max(60, (json.expires_in ?? 3600) - 300) * 1000;
  cachedAccessToken = { token: json.access_token, expiresAtMs: Date.now() + ttlMs };
  return json.access_token;
}

export async function sendPushToTokens(
  tokens: string[],
  payload: { title: string; body: string; data?: Record<string, string> }
): Promise<{ sent: number; failed: number }> {
  const uniqueTokens = Array.from(new Set(tokens.map((t) => t.trim()).filter(Boolean)));
  if (uniqueTokens.length === 0) return { sent: 0, failed: 0 };

  const cfg = getFcmConfig();
  if (!isFcmConfigured(cfg)) return { sent: 0, failed: 0 };

  const accessToken = await getAccessToken(cfg).catch(() => null);
  if (!accessToken) return { sent: 0, failed: uniqueTokens.length };

  let sent = 0;
  let failed = 0;
  const staleTokens: string[] = [];

  await Promise.all(
    uniqueTokens.map(async (token) => {
      try {
        const res = await fetch(
          `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/messages:send`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: {
                token,
                notification: {
                  title: payload.title,
                  body: payload.body,
                },
                data: payload.data || {},
                android: {
                  priority: 'high',
                  notification: {
                    channel_id: 'dfurn_alerts_channel',
                  },
                },
              },
            }),
            signal: AbortSignal.timeout(8000),
          }
        );
        if (res.ok) {
          sent++;
        } else {
          failed++;
          const errText = await res.text().catch(() => '');
          if (res.status === 404 || errText.includes('UNREGISTERED')) {
            staleTokens.push(token);
          }
        }
      } catch {
        failed++;
      }
    })
  );

  if (staleTokens.length > 0) {
    prisma.deviceToken
      .deleteMany({ where: { token: { in: staleTokens } } })
      .catch(() => {});
  }

  return { sent, failed };
}

export async function sendPushToEmployee(
  employeeId: string,
  payload: { title: string; body: string; data?: Record<string, string> }
) {
  if (!employeeId) return { sent: 0, failed: 0 };
  const rows = await prisma.deviceToken
    .findMany({ where: { employeeId }, select: { token: true } })
    .catch(() => []);
  return sendPushToTokens(
    rows.map((r) => r.token),
    payload
  );
}
