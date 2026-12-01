/**
 * D'furn Lead Engine - Automated Deep Enrichment
 * Automatically extracts Decision Makers, Direct Emails, and WhatsApp contacts.
 * Strictly zero em dashes.
 */

import type { BrowserContext, Page } from '@playwright/test';
import { LEAD_CATEGORIES, SCRAPER_CONFIG } from './config';

export interface EnrichmentResult {
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  whatsappPhone: string | null;
  gstin: string | null;
  hiringDetected: boolean;
  commercialFit: 'COMMERCIAL_EXCLUSIVE' | 'MIXED' | 'RESIDENTIAL_ONLY';
  commercialKeywordsFound: string[];
  socialLinks: { linkedin?: string; instagram?: string; website?: string; gstin?: string; hiring?: boolean };
  enrichmentLog: string;
}

const VALID_6_MOBILE_PREFIXES = ['600', '620', '623', '626', '628', '629', '630', '635', '636', '637', '638', '639', '690', '691'];

export function isPlausibleIndianMobile(tenDigits: string): boolean {
  if (!/^[6-9]\d{9}$/.test(tenDigits)) return false;
  if (/^(\d)\1{9}$/.test(tenDigits)) return false;
  if (tenDigits === '9876543210' || tenDigits === '9123456789' || tenDigits === '9999999999') return false;
  if (tenDigits.startsWith('6')) {
    return VALID_6_MOBILE_PREFIXES.some((p) => tenDigits.startsWith(p));
  }
  return true;
}

/**
 * Unwraps Google Ads /aclk?... redirects and /url?q=... wrappers safely.
 */
export function sanitizeMapsWebsiteUrl(rawHref?: string | null): string | null {
  if (!rawHref) return null;
  let candidate = rawHref.trim();
  if (!candidate) return null;

  try {
    const parsed = candidate.startsWith('/')
      ? new URL(candidate, 'https://www.google.com')
      : new URL(candidate.startsWith('http') ? candidate : `https://${candidate}`);

    const host = parsed.hostname.toLowerCase();
    if (host.includes('google.') || host.includes('googleadservices.com') || parsed.pathname.startsWith('/aclk')) {
      const target = parsed.searchParams.get('adurl') || parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (!target || !/^https?:\/\//i.test(target)) return null;
      candidate = target.trim();
    } else {
      candidate = parsed.toString();
    }

    const clean = new URL(candidate);
    if (!/^https?:$/i.test(clean.protocol)) return null;
    if (clean.hostname.toLowerCase().includes('google.') && clean.pathname.startsWith('/maps')) return null;

    for (const p of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid']) {
      clean.searchParams.delete(p);
    }
    return clean.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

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

// Normalize Indian phone numbers without truncating 12-digit +91 or 079/0261/0265 landlines
export function normalizeIndianPhone(rawPhone?: string | null): { phone: string | null; whatsappPhone: string | null } {
  if (!rawPhone) return { phone: null, whatsappPhone: null };

  const decoded = decodeHtmlEntities(rawPhone);
  const digits = decoded.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) return { phone: null, whatsappPhone: null };

  let landlineDigits = digits;
  if (digits.startsWith('910') && digits.length >= 12) {
    landlineDigits = digits.slice(2);
  } else if (digits.startsWith('91') && digits.length === 12) {
    const after91 = digits.slice(2);
    if (/^(79|22|11|80)\d{8}$/.test(after91) || /^(261|265)\d{7}$/.test(after91)) {
      landlineDigits = '0' + after91;
    }
  }

  if (/^0?(79|22|11|80)\d{8}$/.test(landlineDigits)) {
    const d11 = landlineDigits.startsWith('0') ? landlineDigits : '0' + landlineDigits;
    return { phone: `${d11.slice(0, 3)}-${d11.slice(3, 7)} ${d11.slice(7)}`, whatsappPhone: null };
  }
  if (/^0?(261|265)\d{7}$/.test(landlineDigits)) {
    const d11 = landlineDigits.startsWith('0') ? landlineDigits : '0' + landlineDigits;
    return { phone: `${d11.slice(0, 4)}-${d11.slice(4)}`, whatsappPhone: null };
  }

  let tenDigits = '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) tenDigits = digits;
  else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) tenDigits = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) tenDigits = digits.slice(2);
  else if (digits.length === 13 && digits.startsWith('910') && /^[6-9]/.test(digits.slice(3))) tenDigits = digits.slice(3);

  if (tenDigits && isPlausibleIndianMobile(tenDigits)) {
    return {
      phone: `+91 ${tenDigits.slice(0, 5)} ${tenDigits.slice(5)}`,
      whatsappPhone: `+91${tenDigits}`,
    };
  }

  return { phone: null, whatsappPhone: null };
}

const TEMPLATE_PLACEHOLDERS = [
  'tony fred', 'john doe', 'jane doe', 'robert smith', 'james brown',
  'megan star', 'liam fisher', 'julia black', 'lorem ipsum', 'kristen lewis',
  "james o'neil", 'nataliya stepulev', 'alex morgan', 'corporate',
];

function isPlaceholderPerson(name?: string | null): boolean {
  if (!name) return true;
  const lower = name.trim().toLowerCase();
  return lower.length < 4 || TEMPLATE_PLACEHOLDERS.some((p) => lower.includes(p));
}

// Decision maker regex patterns common in Indian corporate/IT & commercial firms
const DECISION_MAKER_PATTERNS = [
  /(?:Founder|Co-Founder|Director|Managing Director|MD|CEO|CTO|COO|CFO|VP|HR Head|Human Resource Head|Admin Head|Operations Head|Facility Head|Facility Manager|Procurement Head|Principal Architect|Design Director|Proprietor|Partner)[:\s\-]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/i,
  /(?:Ar\.|Architect|Er\.)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/i,
  /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*[\-,\(]\s*(?:Founder|Director|CTO|COO|HR Head|Admin Head|Principal|Managing Director|CEO)/i,
];

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

/**
 * Configure aggressive resource blocking on page to accelerate auditing by 5x-10x
 */
export async function setupResourceBlocking(page: Page) {
  await page.route('**/*', (route) => {
    const type = route.request().resourceType();
    if (['image', 'media', 'font', 'stylesheet', 'imageset'].includes(type)) {
      return route.abort();
    }
    const url = route.request().url().toLowerCase();
    if (url.includes('google-analytics') || url.includes('googletagmanager') || url.includes('facebook.net') || url.includes('hotjar')) {
      return route.abort();
    }
    return route.continue();
  });
}

/**
 * Automatically audits a studio/company website to extract decision makers and emails
 */
export async function autoEnrichLead(
  context: BrowserContext,
  websiteUrl: string | null | undefined,
  categoryKey: string,
  rawPhone?: string | null
): Promise<EnrichmentResult> {
  const { phone, whatsappPhone } = normalizeIndianPhone(rawPhone);
  const categoryConfig = LEAD_CATEGORIES[categoryKey] || LEAD_CATEGORIES.CORPORATE_OFFICE;

  const defaultResult: EnrichmentResult = {
    contactPerson: null,
    email: null,
    phone,
    whatsappPhone,
    gstin: null,
    hiringDetected: false,
    commercialFit: 'MIXED',
    commercialKeywordsFound: [],
    socialLinks: {},
    enrichmentLog: 'No website available to enrich.',
  };

  if (!websiteUrl || !websiteUrl.startsWith('http')) {
    return defaultResult;
  }

  const logs: string[] = [];
  const socialLinks: { linkedin?: string; instagram?: string; website?: string; gstin?: string; hiring?: boolean } = { website: websiteUrl };
  let discoveredContact: string | null = null;
  let discoveredEmail: string | null = null;
  let discoveredGstin: string | null = null;
  let hiringDetected = false;
  let finalPhone: string | null = phone;
  let finalWhatsapp: string | null = whatsappPhone;
  const commercialKeywordsFound: Set<string> = new Set();
  let discardKeywordCount = 0;

  const page = await context.newPage();
  await setupResourceBlocking(page);

  try {
    // 1. Visit Homepage
    logs.push('Visiting homepage');
    const response = await page.goto(websiteUrl, {
      waitUntil: 'domcontentloaded',
      timeout: SCRAPER_CONFIG.auditTimeoutMs,
    });

    if (!response || !response.ok()) {
      await page.close();
      return {
        ...defaultResult,
        enrichmentLog: `Website responded with HTTP ${response ? response.status() : 'timeout'}.`,
      };
    }

    // Extract text, JSON-LD & links from homepage
    const homeData = await page.evaluate(() => {
      const jsonLdRaw = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent || '');
      const text = document.body ? document.body.innerText || '' : '';
      const links = Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href') || '');
      const mailtos = links.filter((l) => l.startsWith('mailto:')).map((l) => l.replace('mailto:', '').split('?')[0].trim());
      const telLinks = links.filter((l) => l.startsWith('tel:')).map((l) => l.replace('tel:', '').trim());
      const waLinks = links.filter((l) => l.includes('wa.me') || l.includes('whatsapp.com'));

      const linkedin = links.find((l) => l.includes('linkedin.com/company/') || l.includes('linkedin.com/in/'));
      const instagram = links.find((l) => l.includes('instagram.com/'));

      return { jsonLdRaw, text, mailtos, telLinks, waLinks, linkedin, instagram, links };
    });

    if (homeData.linkedin) socialLinks.linkedin = homeData.linkedin;
    if (homeData.instagram) socialLinks.instagram = homeData.instagram;

    // Parse JSON-LD structured founder/email/phone
    for (const rawBlock of homeData.jsonLdRaw) {
      try {
        const parsed = JSON.parse(rawBlock);
        const items = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
        for (const item of items) {
          if (!discoveredEmail && typeof item?.email === 'string') {
            discoveredEmail = item.email.toLowerCase().trim();
            logs.push(`JSON-LD Email: ${discoveredEmail}`);
          }
          if (!finalPhone && typeof item?.telephone === 'string') {
            const norm = normalizeIndianPhone(item.telephone);
            if (norm.phone) finalPhone = norm.phone;
            if (norm.whatsappPhone && !finalWhatsapp) finalWhatsapp = norm.whatsappPhone;
          }
          if (!discoveredContact) {
            const fName = typeof item?.founder === 'string' ? item.founder : item?.founder?.name;
            if (fName && !isPlaceholderPerson(fName)) {
              discoveredContact = fName.trim();
              logs.push(`JSON-LD Founder: ${discoveredContact}`);
            }
          }
        }
      } catch {}
    }

    // Check emails
    if (!discoveredEmail) {
      if (homeData.mailtos.length > 0) {
        discoveredEmail = homeData.mailtos[0].toLowerCase();
        logs.push(`Email found on homepage mailto: ${discoveredEmail}`);
      } else {
        const emailMatches = homeData.text.match(EMAIL_REGEX);
        if (emailMatches && emailMatches.length > 0) {
          discoveredEmail = emailMatches[0].toLowerCase();
          logs.push(`Email extracted from text: ${discoveredEmail}`);
        }
      }
    }

    // Check tel: & WhatsApp links on page cleanly
    if (!finalPhone && homeData.telLinks.length > 0) {
      for (const tel of homeData.telLinks) {
        const norm = normalizeIndianPhone(tel);
        if (norm.phone) {
          finalPhone = norm.phone;
          if (norm.whatsappPhone && !finalWhatsapp) finalWhatsapp = norm.whatsappPhone;
          break;
        }
      }
    }
    if (!finalWhatsapp && homeData.waLinks.length > 0) {
      const match = homeData.waLinks[0].match(/(?:wa\.me\/|phone=)(\+?\d{10,13})/i);
      if (match) {
        const norm = normalizeIndianPhone(match[1]);
        if (norm.whatsappPhone) finalWhatsapp = norm.whatsappPhone;
      }
    }

    // Check GSTIN & hiring triggers
    const gstMatch = homeData.text.toUpperCase().match(/\b(?:0[1-9]|[12]\d|3[0-8])[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/);
    if (gstMatch) {
      discoveredGstin = gstMatch[0];
      socialLinks.gstin = discoveredGstin;
      logs.push(`GSTIN: ${discoveredGstin}`);
    }
    if (/\b(?:we are hiring|we'?re hiring|open positions|current openings|career opportunities)\b/i.test(homeData.text)) {
      hiringDetected = true;
      socialLinks.hiring = true;
      commercialKeywordsFound.add('active hiring');
    }

    // Check decision maker on homepage (filtering out dummy CMS templates)
    if (!discoveredContact) {
      for (const pattern of DECISION_MAKER_PATTERNS) {
        const match = homeData.text.match(pattern);
        if (match && match[1]) {
          const candidate = match[1].trim();
          if (candidate.length > 4 && candidate.length < 35 && !isPlaceholderPerson(candidate)) {
            discoveredContact = candidate;
            logs.push(`Decision Maker identified on homepage: ${discoveredContact}`);
            break;
          }
        }
      }
    }

    // Keyword audit
    const lowerText = homeData.text.toLowerCase();
    categoryConfig.commercialKeywords.forEach((kw) => {
      if (lowerText.includes(kw)) commercialKeywordsFound.add(kw);
    });
    categoryConfig.discardKeywords.forEach((kw) => {
      if (lowerText.includes(kw)) discardKeywordCount++;
    });

    // 2. Subpage auto-enrichment if contact or email missing
    if (!discoveredContact || !discoveredEmail) {
      const subpageCandidates = homeData.links.filter((href) => {
        const h = href.toLowerCase();
        return (
          h.includes('about') ||
          h.includes('team') ||
          h.includes('leadership') ||
          h.includes('contact') ||
          h.includes('people')
        );
      });

      // Filter and make absolute URLs
      const targetSubpages = Array.from(new Set(subpageCandidates))
        .map((h) => {
          try {
            return new URL(h, websiteUrl).href;
          } catch {
            return null;
          }
        })
        .filter((u): u is string => !!u && u !== websiteUrl && u.startsWith(new URL(websiteUrl).origin))
        .slice(0, 2); // Max 2 subpages to preserve extreme speed

      if (targetSubpages.length > 0) {
        logs.push(`Deep auditing ${targetSubpages.length} subpages`);
        for (const subUrl of targetSubpages) {
          try {
            await page.goto(subUrl, { waitUntil: 'domcontentloaded', timeout: 8000 });
            const subData = await page.evaluate(() => {
              const text = document.body ? document.body.innerText || '' : '';
              const links = Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href') || '');
              const mailtos = links.filter((l) => l.startsWith('mailto:')).map((l) => l.replace('mailto:', '').split('?')[0].trim());
              return { text, mailtos };
            });

            if (!discoveredEmail) {
              if (subData.mailtos.length > 0) {
                discoveredEmail = subData.mailtos[0];
                logs.push(`Email discovered on ${subUrl}: ${discoveredEmail}`);
              } else {
                const em = subData.text.match(EMAIL_REGEX);
                if (em && em.length > 0) {
                  discoveredEmail = em[0];
                  logs.push(`Email extracted on ${subUrl}: ${discoveredEmail}`);
                }
              }
            }

            if (!discoveredContact) {
              for (const pattern of DECISION_MAKER_PATTERNS) {
                const match = subData.text.match(pattern);
                if (match && match[1]) {
                  const candidate = match[1].trim();
                  if (candidate.length > 4 && candidate.length < 35 && !isPlaceholderPerson(candidate)) {
                    discoveredContact = candidate;
                    logs.push(`Decision Maker identified on ${subUrl}: ${discoveredContact}`);
                    break;
                  }
                }
              }
            }

            if (discoveredContact && discoveredEmail) break;
          } catch {
            // Non-blocking timeout on subpage
          }
        }
      }
    }
  } catch (err: any) {
    logs.push(`Enrichment notice: ${err?.message || 'Auditing timeout'}`);
  } finally {
    await page.close();
  }

  // Determine commercial fit
  let commercialFit: 'COMMERCIAL_EXCLUSIVE' | 'MIXED' | 'RESIDENTIAL_ONLY' = 'MIXED';
  if (commercialKeywordsFound.size >= 3 && discardKeywordCount <= 1) {
    commercialFit = 'COMMERCIAL_EXCLUSIVE';
  } else if (discardKeywordCount > 3 && commercialKeywordsFound.size <= 1) {
    commercialFit = 'RESIDENTIAL_ONLY';
  }

  return {
    contactPerson: discoveredContact,
    email: discoveredEmail,
    phone: finalPhone,
    whatsappPhone: finalWhatsapp,
    gstin: discoveredGstin,
    hiringDetected,
    commercialFit,
    commercialKeywordsFound: Array.from(commercialKeywordsFound),
    socialLinks,
    enrichmentLog: logs.join(' · '),
  };
}
