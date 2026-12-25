export const RECENTLY_VIEWED_STORAGE_KEY = 'dfurn_showcase_recently_viewed';
export const MAX_RECENTLY_VIEWED = 6;

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadRecentlyViewedIds(): string[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENTLY_VIEWED);
  } catch {
    return [];
  }
}

export function recordRecentlyViewedId(productId: string): string[] {
  const id = productId.trim();
  if (!id) return loadRecentlyViewedIds();
  const existing = loadRecentlyViewedIds().filter((item) => item !== id);
  const next = [id, ...existing].slice(0, MAX_RECENTLY_VIEWED);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / privacy mode storage errors
    }
  }
  return next;
}
