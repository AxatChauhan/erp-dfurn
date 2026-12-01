/**
 * D'furn Lead Scout - Website Raw Multi-Page Harvester
 * Native Fetch + Zero Bloat + High Concurrency Guard
 * Extracts Phones, Emails, WhatsApp, Legal Entity, and LinkedIn
 * Strictly zero em dashes in code, comments, and strings.
 */

import type { RawHarvestDossier, DiscoveredCandidate } from './types';

const COMMON_CRAWL_PATHS = [
  '/',
  '/about',
  '/about-us',
  '/contact',
  '/contact-us',
  '/projects',
  '/portfolio',
  '/clients',
  '/infrastructure',
  '/facilities',
  '/services',
  '/team',
  '/privacy-policy',
  '/terms',
];

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

const DISQUALIFIED_ENTITY_PREFIXES = new Set([
  'privacy', 'policy', 'terms', 'conditions', 'service', 'services', 'copyright',
  'all', 'rights', 'reserved', 'our', 'the', 'notice', 'disclaimer'
]);

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&#x2B;/gi, '+')
    .replace(/&#43;/g, '+')
    .replace(/%2B/gi, '+')
    .replace(/%20/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCharCode(parseInt(dec, 10)); } catch { return _; }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCharCode(parseInt(hex, 16)); } catch { return _; }
    })
    .trim();
}

function cleanHtmlToText(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x2B;/gi, '+')
    .replace(/&#43;/g, '+')
    .replace(/%2B/gi, '+')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLinks(html: string): {
  tel: string[];
  mailto: string[];
  whatsapp: string[];
  linkedin: string[];
  instagram: string[];
  facebook: string[];
  youtube: string[];
  twitter: string[];
} {
  const tel: string[] = [];
  const mailto: string[] = [];
  const whatsapp: string[] = [];
  const linkedin: string[] = [];
  const instagram: string[] = [];
  const facebook: string[] = [];
  const youtube: string[] = [];
  const twitter: string[] = [];

  const telMatches = html.matchAll(/href=["']tel:([^"']+)["']/gi);
  for (const m of telMatches) {
    const rawVal = m[1].trim();
    const val = decodeHtmlEntities(rawVal);
    if (val && !tel.includes(val)) tel.push(val);
  }

  const mailMatches = html.matchAll(/href=["']mailto:([^"'\s?]+)[^"']*["']/gi);
  for (const m of mailMatches) {
    const rawVal = m[1].toLowerCase().trim();
    const val = decodeHtmlEntities(rawVal);
    if (val && !mailto.includes(val)) mailto.push(val);
  }

  const waMatches = html.matchAll(/href=["']([^"']*(?:wa\.me|api\.whatsapp\.com)[^"']*)["']/gi);
  for (const m of waMatches) {
    const rawVal = m[1].trim();
    const val = decodeHtmlEntities(rawVal);
    if (val && !whatsapp.includes(val)) whatsapp.push(val);
  }

  const liMatches = html.matchAll(/href=["'](https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|company)\/[^"'?\s#]+)["']/gi);
  for (const m of liMatches) {
    const val = m[1].trim();
    if (val && !linkedin.includes(val)) linkedin.push(val);
  }

  const igMatches = html.matchAll(/href=["'](https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9_.]+)\/?)[^"']*["']/gi);
  for (const m of igMatches) {
    const handle = m[2].toLowerCase();
    if (!['p', 'explore', 'reels', 'stories', 'share', 'accounts'].includes(handle)) {
      const val = m[1].trim();
      if (!instagram.includes(val)) instagram.push(val);
    }
  }

  const fbMatches = html.matchAll(/href=["'](https?:\/\/(?:www\.)?(?:facebook\.com|fb\.com)\/([a-zA-Z0-9_.-]+)\/?)[^"']*["']/gi);
  for (const m of fbMatches) {
    const page = m[2].toLowerCase();
    if (!['sharer', 'share', 'dialog', 'plugins', 'tr'].includes(page)) {
      const val = m[1].trim();
      if (!facebook.includes(val)) facebook.push(val);
    }
  }

  const ytMatches = html.matchAll(/href=["'](https?:\/\/(?:www\.)?youtube\.com\/(?:@|c\/|channel\/)?([a-zA-Z0-9_.-]+)\/?)[^"']*["']/gi);
  for (const m of ytMatches) {
    const ch = m[2].toLowerCase();
    if (!['watch', 'embed', 'results', 'feed'].includes(ch)) {
      const val = m[1].trim();
      if (!youtube.includes(val)) youtube.push(val);
    }
  }

  const twMatches = html.matchAll(/href=["'](https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)\/?)[^"']*["']/gi);
  for (const m of twMatches) {
    const handle = m[2].toLowerCase();
    if (!['intent', 'share', 'home', 'search'].includes(handle)) {
      const val = m[1].trim();
      if (!twitter.includes(val)) twitter.push(val);
    }
  }

  return { tel, mailto, whatsapp, linkedin, instagram, facebook, youtube, twitter };
}

function extractLegalEntityName(text: string): string | null {
  if (!text) return null;
  const regex = /\b([A-Z][a-zA-Z0-9&']+(?:\s+[A-Z][a-zA-Z0-9&']+){0,5}\s+(?:Private\s+Limited|Pvt\.?\s*Ltd\.?|Limited|LLP))\b/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const candidate = match[1].trim();
    const firstWord = candidate.split(/\s+/)[0].toLowerCase();
    if (DISQUALIFIED_ENTITY_PREFIXES.has(firstWord)) continue;
    if (candidate.length < 5 || candidate.length > 60) continue;
    return candidate;
  }
  return null;
}

export async function crawlWebsiteRaw(
  candidate: DiscoveredCandidate,
  options?: { timeoutMs?: number; signal?: AbortSignal }
): Promise<RawHarvestDossier> {
  const timeoutMs = options?.timeoutMs || 8000;
  const dossier: RawHarvestDossier = {
    candidate,
    websitePages: [],
    linkedinUrls: [],
    legalEntityName: null,
  };

  if (!candidate.website) return dossier;

  let origin = candidate.website.trim();
  if (!origin.startsWith('http://') && !origin.startsWith('https://')) {
    origin = 'https://' + origin;
  }

  try {
    const baseUrl = new URL(origin);
    const domainOrigin = baseUrl.origin;

    const pathsToCrawl = COMMON_CRAWL_PATHS.slice(0, 6);
    const uniqueLinkedIn = new Set<string>();
    const uniqueInstagram = new Set<string>();
    const uniqueFacebook = new Set<string>();
    const uniqueYouTube = new Set<string>();
    const uniqueTwitter = new Set<string>();

    await Promise.all(
      pathsToCrawl.map(async (subpath) => {
        if (options?.signal?.aborted) return;
        const targetUrl = new URL(subpath, domainOrigin).toString();
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);

          const res = await fetch(targetUrl, {
            headers: BROWSER_HEADERS,
            signal: controller.signal,
          });
          clearTimeout(timer);

          if (!res.ok) return;
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('text/html')) return;

          const html = await res.text();
          if (!html || html.length < 100) return;

          const text = cleanHtmlToText(html);
          const links = extractLinks(html);

          for (const li of links.linkedin) uniqueLinkedIn.add(li);
          for (const ig of links.instagram) uniqueInstagram.add(ig);
          for (const fb of links.facebook) uniqueFacebook.add(fb);
          for (const yt of links.youtube) uniqueYouTube.add(yt);
          for (const tw of links.twitter) uniqueTwitter.add(tw);

          if (!dossier.legalEntityName && (subpath === '/privacy-policy' || subpath === '/terms' || subpath === '/')) {
            const detected = extractLegalEntityName(text);
            if (detected) dossier.legalEntityName = detected;
          }

          dossier.websitePages.push({
            path: subpath,
            text: text.slice(0, 8000),
            telLinks: links.tel,
            mailtoLinks: links.mailto,
            whatsAppLinks: links.whatsapp,
            linkedInLinks: links.linkedin,
          });
        } catch {
          // Individual subpath failure is expected (e.g. 404 for /leadership)
        }
      })
    );

    dossier.linkedinUrls = Array.from(uniqueLinkedIn);
    dossier.socialUrls = {
      instagram: Array.from(uniqueInstagram)[0] || undefined,
      facebook: Array.from(uniqueFacebook)[0] || undefined,
      youtube: Array.from(uniqueYouTube)[0] || undefined,
      twitter: Array.from(uniqueTwitter)[0] || undefined,
    };
  } catch {
    // Malformed website URL
  }

  return dossier;
}
