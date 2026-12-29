type MemoryEntry<T> = {
  value: T;
  expiresAt: number;
};

const MAX_MEMORY_ENTRIES = 250;
const memoryCache = new Map<string, MemoryEntry<unknown>>();

function getRedisRestConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.REDIS_REST_URL?.trim() ||
    '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.REDIS_REST_TOKEN?.trim() ||
    '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

function monotonicNowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : 0;
}

function setMemory<T>(key: string, value: T, ttlSeconds: number) {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES && !memoryCache.has(key)) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  memoryCache.delete(key);
  memoryCache.set(key, {
    value,
    expiresAt: monotonicNowMs() + Math.max(1, ttlSeconds) * 1000,
  });
}

function getMemory<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (monotonicNowMs() > hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  memoryCache.delete(key);
  memoryCache.set(key, hit);
  return hit.value as T;
}

async function redisGet<T>(key: string): Promise<T | null> {
  const cfg = getRedisRestConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(1200),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { result?: string | null } | null;
    if (!json || typeof json.result !== 'string') return null;
    return JSON.parse(json.result) as T;
  } catch {
    return null;
  }
}

async function redisSet<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  const cfg = getRedisRestConfig();
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/set/${encodeURIComponent(key)}?EX=${Math.max(1, Math.round(ttlSeconds))}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      // Upstash REST POST /set stores request body verbatim, so serialize once
      body: JSON.stringify(value),
      signal: AbortSignal.timeout(1200),
    });
  } catch {
    // Non-fatal: memory fallback still holds the entry
  }
}

/**
 * Reads from in-memory LRU or external Redis REST cache (when configured),
 * falling back cleanly to `loader()` and populating both layers.
 */
export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<T> {
  const local = getMemory<T>(key);
  if (local !== null) return local;

  const remote = await redisGet<T>(key);
  if (remote !== null) {
    setMemory(key, remote, ttlSeconds);
    return remote;
  }

  const fresh = await loader();
  setMemory(key, fresh, ttlSeconds);
  void redisSet(key, fresh, ttlSeconds);
  return fresh;
}

/**
 * Invalidates cached entries matching any of the given prefixes in memory
 * and (if configured) scans/deletes matching keys in Redis.
 */
export async function cacheInvalidatePrefixes(prefixes: string[]): Promise<void> {
  for (const key of Array.from(memoryCache.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      memoryCache.delete(key);
    }
  }

  const cfg = getRedisRestConfig();
  if (!cfg) return;

  for (const prefix of prefixes) {
    try {
      let cursor = '0';
      const matched: string[] = [];
      let safety = 0;
      do {
        const scanRes = await fetch(
          `${cfg.url}/scan/${cursor}?match=${encodeURIComponent(`${prefix}*`)}&count=100`,
          {
            headers: { Authorization: `Bearer ${cfg.token}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(1500),
          }
        );
        if (!scanRes.ok) break;
        const scanJson = (await scanRes.json().catch(() => null)) as {
          result?: [string, string[]];
        } | null;
        if (!Array.isArray(scanJson?.result) || scanJson.result.length < 2) break;
        cursor = String(scanJson.result[0] ?? '0');
        const batch = Array.isArray(scanJson.result[1]) ? scanJson.result[1] : [];
        matched.push(...batch);
        safety += 1;
      } while (cursor !== '0' && safety < 20);

      for (let i = 0; i < matched.length; i += 50) {
        const chunk = matched.slice(i, i + 50);
        await fetch(`${cfg.url}/del/${chunk.map((k) => encodeURIComponent(k)).join('/')}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.token}` },
          signal: AbortSignal.timeout(1500),
        });
      }
    } catch {
      // Non-fatal
    }
  }
}
