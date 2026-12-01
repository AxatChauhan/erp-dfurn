/**
 * D'furn Lead Scout - MCA21 / ROC Official Registry Harvester
 * Zero-Cost Public Search + DIN & Director Extraction
 * Strictly zero em dashes in code, comments, and strings.
 */

import type { McaIntelSummary } from './types';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

function formatNameFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export interface McaSearchResult {
  mcaIntel: McaIntelSummary | null;
  mcaDirectors: Array<{ din: string; name: string }>;
  matchedSlug?: string;
  source: string;
}

export async function queryMcaRegistry(
  companyQuery: string,
  options?: { timeoutMs?: number; signal?: AbortSignal; alternateQuery?: string }
): Promise<McaSearchResult> {
  const timeoutMs = options?.timeoutMs || 7000;
  const emptyResult: McaSearchResult = {
    mcaIntel: null,
    mcaDirectors: [],
    source: 'MCA21_ROC_QUICKCOMPANY',
  };

  if (!companyQuery || companyQuery.trim().length < 3) return emptyResult;

  const queriesToAttempt = [companyQuery.trim()];
  if (options?.alternateQuery && options.alternateQuery.trim() !== companyQuery.trim()) {
    queriesToAttempt.push(options.alternateQuery.trim());
  }

  // Also try query with common corporate suffixes removed if initial has them
  const stripped = companyQuery
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|co\.?|corporation|inc)\b/gi, '')
    .trim();
  if (stripped.length >= 3 && !queriesToAttempt.includes(stripped)) {
    queriesToAttempt.push(stripped);
  }

  for (const q of queriesToAttempt) {
    if (options?.signal?.aborted) break;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const searchUrl = `https://www.quickcompany.in/search?q=${encodeURIComponent(q)}`;
      const searchRes = await fetch(searchUrl, {
        headers: BROWSER_HEADERS,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!searchRes.ok) continue;
      const searchHtml = await searchRes.text();
      if (!searchHtml || searchHtml.length < 500) continue;

      const slugMatches = Array.from(searchHtml.matchAll(/\/company\/([a-z0-9-]+)/gi)).map((m) => m[1]);
      if (slugMatches.length === 0) continue;

      // Select candidate slug: prioritize one that contains query words
      const qTokens = q.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
      let selectedSlug = slugMatches[0];
      for (const slug of slugMatches) {
        if (qTokens.some((tok) => slug.includes(tok))) {
          selectedSlug = slug;
          break;
        }
      }

      if (!selectedSlug) continue;

      // Fetch company detail page
      const compController = new AbortController();
      const compTimer = setTimeout(() => compController.abort(), timeoutMs);

      const compUrl = `https://www.quickcompany.in/company/${selectedSlug}`;
      const compRes = await fetch(compUrl, {
        headers: BROWSER_HEADERS,
        signal: compController.signal,
      });
      clearTimeout(compTimer);

      if (!compRes.ok) continue;
      const compHtml = await compRes.text();

      // Clean lines for structured key-value extraction
      const lines = compHtml
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, '\n')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const getFieldValue = (label: string): string | null => {
        const idx = lines.findIndex((l) => l.toLowerCase() === label.toLowerCase());
        if (idx !== -1 && idx + 1 < lines.length) {
          const val = lines[idx + 1];
          if (val && !val.startsWith('<') && val.length < 120) {
            return val;
          }
        }
        return null;
      };

      // 1. Extract CIN or LLPIN
      const cinMatch = compHtml.match(/[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}/);
      const llpinMatch = compHtml.match(/[A-Z]{3}-\d{4}/);
      const cin = cinMatch ? cinMatch[0] : (llpinMatch ? llpinMatch[0] : null);

      // 2. Extract Status
      const status = getFieldValue('Status') || (compHtml.includes('Active') ? 'Active' : null);

      // 3. Extract Incorporation Date / Age
      const incorporationDate = getFieldValue('Date of Incorporation');
      let companyAgeYears: number | null = null;
      if (incorporationDate) {
        const yearMatch = incorporationDate.match(/\d{4}/);
        if (yearMatch) {
          const incYear = parseInt(yearMatch[0], 10);
          const currentYear = new Date().getFullYear();
          if (incYear > 1950 && incYear <= currentYear) {
            companyAgeYears = currentYear - incYear;
          }
        }
      }

      // 4. Extract ROC Office, Industry & Sub Category
      const rocRaw = getFieldValue('State / ROC');
      const rocOffice = rocRaw ? (rocRaw.includes('/') ? rocRaw.split('/')[1].trim() : rocRaw) : null;
      const industry = getFieldValue('Industry');
      const subCategory = getFieldValue('Sub Category');

      // 5. Extract Paid-up Capital & Authorized Capital
      const rawPaidCap = getFieldValue('Paid Up Capital');
      const paidUpCapital = rawPaidCap ? (rawPaidCap.startsWith('Rs') ? rawPaidCap : 'Rs. ' + rawPaidCap) : null;
      const rawAuthCap = getFieldValue('Authorised Capital');
      const authorizedCapital = rawAuthCap ? (rawAuthCap.startsWith('Rs') ? rawAuthCap : 'Rs. ' + rawAuthCap) : null;
      const lastBalanceSheet = getFieldValue('Last Balance Sheet');
      const classOfCompany = selectedSlug.includes('llp')
        ? 'Limited Liability Partnership'
        : (selectedSlug.includes('private') ? 'Private Limited' : 'Public Limited');

      // 6. Extract Registered Directors with DINs
      const mcaDirectors: Array<{ din: string; name: string }> = [];
      const dirMatches = compHtml.matchAll(/\/directors\/(\d{8})-([a-z0-9-]+)/gi);
      for (const dm of dirMatches) {
        const din = dm[1];
        const rawNameSlug = dm[2];
        const formattedName = formatNameFromSlug(rawNameSlug);
        if (!mcaDirectors.some((d) => d.din === din)) {
          mcaDirectors.push({
            din,
            name: formattedName,
          });
        }
      }

      const mcaIntel: McaIntelSummary = {
        cin,
        legalEntityName: formatNameFromSlug(selectedSlug),
        status,
        companyAgeYears,
        incorporationDate,
        paidUpCapital,
        authorizedCapital,
        rocOffice,
        industry,
        subCategory,
        classOfCompany,
        lastBalanceSheet,
        sourceUrl: compUrl,
      };

      return {
        mcaIntel,
        mcaDirectors,
        matchedSlug: selectedSlug,
        source: 'MCA21_ROC_QUICKCOMPANY',
      };
    } catch {
      // Individual query attempt failed, try next
    }
  }

  return emptyResult;
}
