export interface SearchableProduct {
  id: string;
  name: string;
  category: string;
  collectionCategory?: string;
  materials: string;
  tagline: string;
}

const SEARCH_SYNONYMS: Record<string, string[]> = {
  couch: ['sofa', 'modular', 'sectional'],
  settee: ['sofa'],
  patio: ['outdoor', 'terrace', 'balcony'],
  garden: ['outdoor'],
  terrace: ['outdoor'],
  dining: ['table'],
  desk: ['table'],
  jhoola: ['swing'],
  jhula: ['swing'],
  hammock: ['swing', 'daybed'],
  recliner: ['lounger', 'daybed'],
  seat: ['chair', 'sofa', 'lounger'],
  wicker: ['woven', 'rope'],
  cane: ['woven'],
  metal: ['aluminum', 'steel'],
  wood: ['acacia', 'teak', 'hardwood'],
};

/**
 * Computes bounded Damerau-Levenshtein edit distance (supports adjacent transpositions).
 * Stops early once distance exceeds maxDist.
 */
function editDistanceWithin(a: string, b: string, maxDist: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lenB; j += 1) dp[0][j] = j;

  for (let i = 1; i <= lenA; i += 1) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lenB; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[lenA][lenB];
}

function scoreTokenAgainstWords(token: string, haystack: string, words: string[]): number {
  if (haystack.includes(token)) return 3;

  const expanded = SEARCH_SYNONYMS[token];
  if (expanded && expanded.some((syn) => haystack.includes(syn))) {
    return 2;
  }

  // Keep 1-3 char queries strict to avoid noisy false positives
  if (token.length < 4) return 0;

  const maxDist = token.length >= 7 ? 2 : 1;
  for (const w of words) {
    if (w.length < 3) continue;
    if (w.startsWith(token.slice(0, 3)) && w.includes(token.slice(0, 3))) {
      const dist = editDistanceWithin(token, w, maxDist);
      if (dist <= maxDist) return 1;
    } else {
      const dist = editDistanceWithin(token, w, maxDist);
      if (dist <= maxDist) return 1;
    }
  }
  return 0;
}

/**
 * Forgiving showcase search: matches multi-word queries, common furniture synonyms,
 * and typo-tolerant tokens while ranking exact matches ahead of fuzzy hits.
 */
export function filterProductsByQuery<T extends SearchableProduct>(
  products: T[],
  query: string
): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return products;

  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return products;

  const ranked: Array<{ product: T; score: number }> = [];

  for (const product of products) {
    const haystack = [
      product.name,
      product.category,
      product.collectionCategory ?? '',
      product.materials,
      product.tagline,
    ]
      .join(' ')
      .toLowerCase();

    const words = haystack
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 0);

    let totalScore = 0;
    let allMatched = true;

    for (const token of tokens) {
      const score = scoreTokenAgainstWords(token, haystack, words);
      if (score === 0) {
        allMatched = false;
        break;
      }
      totalScore += score;
    }

    if (allMatched) {
      if (product.name.toLowerCase().includes(normalized)) {
        totalScore += 5;
      }
      ranked.push({ product, score: totalScore });
    }
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked.map((r) => r.product);
}
