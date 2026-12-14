interface AttemptBucket {
  count: number;
  windowStartMs: number;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const buckets = new Map<string, AttemptBucket>();

export function getLoginThrottleKey(req: Request, username: string): string {
  const fwd = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'local';
  const ip = fwd.split(',')[0]?.trim() || 'local';
  return `${ip}:${username.trim().toLowerCase()}`;
}

export function checkLoginRateLimit(key: string, nowMs: number = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = buckets.get(key);
  if (!entry) return { allowed: true, retryAfterSeconds: 0 };

  if (nowMs - entry.windowStartMs > WINDOW_MS) {
    buckets.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_ATTEMPTS) {
    const remainingMs = Math.max(1000, WINDOW_MS - (nowMs - entry.windowStartMs));
    return { allowed: false, retryAfterSeconds: Math.ceil(remainingMs / 1000) };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string, nowMs: number = Date.now()): void {
  const entry = buckets.get(key);
  if (!entry || nowMs - entry.windowStartMs > WINDOW_MS) {
    buckets.set(key, { count: 1, windowStartMs: nowMs });
    return;
  }
  entry.count += 1;
}

export function clearLoginFailures(key: string): void {
  buckets.delete(key);
}
