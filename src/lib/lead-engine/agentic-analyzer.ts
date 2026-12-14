/**
 * D'furn Lead Scout - Agentic Multi-Touch Semantic Analyzer & Reconciler
 * Google Maps + Website + MCA21 Registry + LinkedIn Multi-Touch Reconciliation
 * Strictly zero em dashes in code, comments, strings, and logs.
 */

import type {
  RawHarvestDossier,
  AnalyzedLeadResult,
  LabeledContactPhone,
  LabeledContactEmail,
  DecisionMakerEntry,
  PrimaryDecisionMakerSummary,
  McaIntelSummary,
  LinkedInIntelSummary,
  MultiTouchAuditRecord,
} from './types';
import { getSegmentForCategory, getCategoryConfig } from './config';
import { extractVerifiedOfficeSqFt } from './sqft-extractor';

function extractScaleSummary(text: string, _category: string): string | null {
  const scaleMatches: string[] = [];

  const bedMatch = text.match(/\b(\d+)\s*(?:beds?|bedded)\b/i);
  if (bedMatch) scaleMatches.push(`${bedMatch[1]}-bed facility`);

  const studentMatch = text.match(/\b(\d+[\d,]*)\s*(?:students?|learners?)\b/i);
  if (studentMatch) scaleMatches.push(`${studentMatch[1]} student capacity`);

  const sqftMatch = text.match(/\b(\d+[\d,]*)\s*(?:sq\.?\s*ft|sqft|square\s+feet)\b/i);
  if (sqftMatch) scaleMatches.push(`${sqftMatch[1]} sq.ft premises`);

  const branchMatch = text.match(/\b(\d+)\s*(?:branches|campuses|locations|units|centers)\b/i);
  if (branchMatch) scaleMatches.push(`${branchMatch[1]} physical centers`);

  if (scaleMatches.length > 0) {
    return scaleMatches.slice(0, 2).join(' · ');
  }

  return null;
}

const UI_NAVIGATION_BLOCKLIST = [
  'quick links', 'useful links', 'about us', 'about our company', 'our services',
  'services offered', 'our mission', 'our vision', 'read more', 'click here',
  'contact us', 'get in touch', 'all rights reserved', 'terms and conditions',
  'terms of service', 'privacy policy', 'disclaimer', 'request a quote',
  'download brochure', 'navigation', 'menu', 'home', 'follow us', 'send message',
  'enquire now', 'call us today', 'connect with us', 'frequently asked questions',
  'copyright', 'cookie policy', 'view all', 'view more', 'latest news', 'blog'
];

function isCleanProjectLine(text: string): boolean {
  if (!text || text.length < 10 || text.length > 90) return false;
  const lower = text.toLowerCase().trim();
  if (UI_NAVIGATION_BLOCKLIST.some((junk) => lower.includes(junk))) return false;
  const wordCount = lower.split(/\s+/).length;
  if (wordCount < 2 || wordCount > 12) return false;
  return true;
}

function extractNotableProjects(websitePages: Array<{ path: string; text: string }>): string[] {
  const projects: string[] = [];
  const projectPages = websitePages.filter((p) =>
    ['/projects', '/portfolio', '/clients', '/infrastructure', '/facilities', '/work', '/case-studies'].some((sub) => p.path.includes(sub))
  );

  for (const page of projectPages) {
    const lines = page.text.split('\n').map((l) => l.trim()).filter((l) => isCleanProjectLine(l));
    for (const l of lines) {
      if (!projects.includes(l)) {
        projects.push(l);
        if (projects.length >= 3) break;
      }
    }
    if (projects.length >= 3) break;
  }

  return projects;
}

function extractBusinessOverview(websitePages: Array<{ path: string; text: string }>, candidateName: string): string | null {
  const aboutPage = websitePages.find((p) => p.path.includes('about')) || websitePages[0];
  if (!aboutPage || !aboutPage.text) {
    return null;
  }

  const sentences = aboutPage.text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25 && s.length < 180 && !s.toLowerCase().includes('cookie') && !s.toLowerCase().includes('rights reserved'));

  if (sentences.length > 0) {
    return sentences.slice(0, 2).join(' ');
  }

  return null;
}

const RESIDENTIAL_INDICATORS = [
  '2bhk', '3bhk', '4bhk', 'modular kitchen', 'kitchen trolley', 'wardrobe design',
  'pooja room', 'home decor', 'residence interior', 'residential interior', 'villa interior',
  'bungalow interior', 'curtain store', 'mattress shop',
];

const COMMERCIAL_INDICATORS = [
  'office', 'workstation', 'commercial', 'corporate', 'turnkey', 'b2b', 'cubicle',
  'conference', 'industrial', 'plant', 'factory', 'headquarters',
];

const RETAIL_BLOCKLIST = [
  'clothing store', 'boutique', 'jewellers', 'jeweller', 'jewellery', 'bakery', 'cafe', 'restaurant',
  'salon', 'beauty parlour', 'spa', 'gym', 'sweet shop', 'hardware store', 'kirana', 'medical store',
  'chemist', 'pharmacy retail',
];

const CONSUMER_SERVICES_BLOCKLIST = [
  'mobile repair', 'computer repair shop', 'car wash', 'laundry service', 'dry cleaner', 'used laptops',
];

const UI_AND_GENERIC_WORDS = new Set([
  'blog', 'broker', 'partner', 'partners', 'community', 'careers', 'career',
  'landlord', 'sitemap', 'press', 'room', 'privacy', 'policy', 'terms', 'service',
  'services', 'about', 'contact', 'board', 'directors', 'director', 'investors',
  'investor', 'certifications', 'certification', 'overview', 'portfolio', 'team',
  'our', 'page', 'home', 'client', 'clients', 'case', 'studies', 'study', 'events',
  'event', 'news', 'media', 'solutions', 'solution', 'technologies', 'technology',
  'company', 'group', 'industries', 'industry', 'commercial', 'residential', 'office',
  'offices', 'space', 'spaces', 'coworking', 'managed', 'flexible', 'enterprise',
  'center', 'centre', 'hub', 'hubs', 'tower', 'towers', 'floor', 'road', 'street',
  'city', 'state', 'india', 'gujarat', 'ahmedabad', 'pvt', 'ltd', 'limited',
  'private', 'llp', 'co', 'corp', 'corporation', 'inc', 'incorporation', 'non',
  'executive', 'independent', 'chairperson', 'chairman', 'president', 'vice',
  'head', 'lead', 'manager', 'officer', 'developer', 'designer', 'consultant',
  'member', 'members', 'leadership', 'management', 'governance', 'advisory',
  'portal', 'login', 'register', 'sign', 'view', 'read', 'more', 'here',
  'click', 'download', 'pdf', 'menu', 'nav', 'footer', 'header', 'search', 'find'
]);

function isValidHumanName(raw: string): boolean {
  if (!raw) return false;
  const cleaned = raw.replace(/\b(Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Shri|Smt)\b/gi, '').trim();
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > 3) return false;
  for (const t of tokens) {
    const clean = t.toLowerCase().replace(/[^a-z]/g, '');
    if (clean.length < 2) return false;
    if (UI_AND_GENERIC_WORDS.has(clean)) return false;
    if (!/^[A-Z][a-z]+$/.test(t)) return false;
  }
  return true;
}

function cleanHumanName(raw: string): string {
  return raw.replace(/\b(Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Shri|Smt)\b/gi, '').replace(/\s+/g, ' ').trim();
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

function normalizeIndianPhone(raw: string): string {
  if (!raw) return '';
  const decoded = decodeHtmlEntities(raw);
  const trimmed = decoded.trim();
  const digits = trimmed.replace(/\D/g, '');

  // Detect Ahmedabad / Gandhinagar landline (STD 079)
  // Landlines in Ahmedabad are 8 digits starting with 2, 3, 4, 5, 6
  if (
    /^(?:\+?91[\s-]?)?0?79[\s-]?\d{6,8}$/.test(trimmed) ||
    (digits.startsWith('079') && digits.length === 11) ||
    (digits.startsWith('9179') && digits.length === 12 && ['2', '3', '4', '5', '6'].includes(digits[4])) ||
    (digits.startsWith('79') && digits.length === 10 && ['2', '3', '4', '5', '6'].includes(digits[2]))
  ) {
    const localPart = digits.startsWith('9179')
      ? digits.slice(4)
      : digits.startsWith('079')
      ? digits.slice(3)
      : digits.startsWith('79')
      ? digits.slice(2)
      : digits;
    return '079 ' + localPart;
  }

  // Detect other Gujarat/Indian landlines (0261 Surat, 0265 Vadodara, 0281 Rajkot, 022 Mumbai, 011 Delhi, 080 Bangalore, 020 Pune)
  const stdMatch = trimmed.match(/^(?:\+?91[\s-]?)?(0(?:261|265|281|278|288|22|11|80|20|40))[\s-]?(\d{6,8})$/);
  if (stdMatch) {
    return stdMatch[1] + ' ' + stdMatch[2];
  }

  // Indian Mobile: 10 digits starting with 6, 7, 8, 9
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return '+91 ' + digits;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return '+91 ' + digits.slice(1);
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return '+91 ' + digits.slice(2);
  }

  return trimmed;
}

function normalizeFuzzyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|co\.?|and|ahmedabad|gujarat)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
}

function matchDirectorAgainstMca(
  webName: string,
  mcaList: Array<{ din: string; name: string }>
): { din: string; legalName: string } | null {
  const webToks = webName.toLowerCase().split(/\s+/).filter(Boolean);
  if (webToks.length < 2) return null;

  for (const mca of mcaList) {
    const mcaToks = mca.name.toLowerCase().split(/\s+/).filter(Boolean);
    if (mcaToks.length < 2) continue;

    // Check first name and surname match
    const webFirst = webToks[0];
    const webLast = webToks[webToks.length - 1];
    const mcaFirst = mcaToks[0];
    const mcaLast = mcaToks[mcaToks.length - 1];

    if (webFirst === mcaFirst && webLast === mcaLast) {
      return { din: mca.din, legalName: mca.name };
    }

    // Check if web tokens are a complete subset of mca tokens in order
    if (webToks.every((t) => mcaToks.includes(t))) {
      return { din: mca.din, legalName: mca.name };
    }
  }

  return null;
}

export function analyzeLeadDossier(
  dossier: RawHarvestDossier,
  requestedCategory: string,
  requestedArea: string
): AnalyzedLeadResult {
  const { candidate, websitePages, mcaIntelData, mcaDirectors = [] } = dossier;
  const combinedText = [
    candidate.companyName,
    candidate.address || '',
    ...websitePages.map((p) => p.text),
    dossier.legalEntityName || '',
  ].join(' ');

  const lowerText = combinedText.toLowerCase();

  const { key: categoryKey, config: catConfig } = getCategoryConfig(requestedCategory);
  const segment = getSegmentForCategory(categoryKey);

  // 1. Commercial Qualification Evaluation
  let isQualified = true;
  let rejectionReason: string | undefined;

  // Check permanently closed status
  if (
    candidate.operatingStatus &&
    (candidate.operatingStatus.toLowerCase().includes('closed') || candidate.operatingStatus.toLowerCase().includes('permanently'))
  ) {
    isQualified = false;
    rejectionReason = 'REJECTED_PERMANENTLY_CLOSED';
  }

  const nameAndCat = `${candidate.companyName} ${candidate.category || ''}`.toLowerCase();

  // Check category-specific discard keywords
  if (isQualified && catConfig?.discardKeywords) {
    for (const discardWord of catConfig.discardKeywords) {
      const regex = new RegExp(`(^|\\s|\\b)${discardWord}(\\b|\\s|$)`, 'i');
      if (regex.test(nameAndCat) || regex.test(lowerText.slice(0, 3000))) {
        isQualified = false;
        rejectionReason = `REJECTED_CATEGORY_DISCARD_${discardWord.toUpperCase().replace(/\s+/g, '_')}`;
        break;
      }
    }
  }

  // Check retail consumer shops (strict word boundary)
  if (isQualified) {
    for (const word of RETAIL_BLOCKLIST) {
      const regex = new RegExp(`(^|\\s|\\b)${word}(\\b|\\s|$)`, 'i');
      if (regex.test(nameAndCat)) {
        isQualified = false;
        rejectionReason = 'REJECTED_RETAIL_SHOP';
        break;
      }
    }
  }

  // Check consumer micro services
  if (isQualified) {
    for (const word of CONSUMER_SERVICES_BLOCKLIST) {
      const regex = new RegExp(`(^|\\s|\\b)${word}(\\b|\\s|$)`, 'i');
      if (regex.test(nameAndCat)) {
        isQualified = false;
        rejectionReason = 'REJECTED_CONSUMER_SERVICES';
        break;
      }
    }
  }

  // Check residential decorator vs commercial fit
  if (isQualified) {
    const isInteriorOrDecorEntity =
      nameAndCat.includes('interior') ||
      nameAndCat.includes('furniture') ||
      nameAndCat.includes('decor') ||
      nameAndCat.includes('kitchen');

    if (isInteriorOrDecorEntity) {
      const hasResidentialFocus = RESIDENTIAL_INDICATORS.some((w) => lowerText.includes(w));
      const hasCommercialFocus = COMMERCIAL_INDICATORS.some((w) => lowerText.includes(w));
      if (hasResidentialFocus && !hasCommercialFocus) {
        isQualified = false;
        rejectionReason = 'REJECTED_RESIDENTIAL';
      }
    } else {
      if (
        nameAndCat.includes('modular kitchen') ||
        nameAndCat.includes('curtain store') ||
        nameAndCat.includes('mattress shop') ||
        nameAndCat.includes('home decor')
      ) {
        isQualified = false;
        rejectionReason = 'REJECTED_RESIDENTIAL';
      }
    }
  }

  // 2. Comprehensive Email Extraction & Department Labeling
  const allEmailsMap = new Map<string, LabeledContactEmail>();
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  const textEmails = combinedText.match(emailRegex) || [];
  const mailtoEmails = websitePages.flatMap((p) => p.mailtoLinks);

  for (const raw of [...textEmails, ...mailtoEmails]) {
    const email = raw.toLowerCase().trim();
    if (email.endsWith('.png') || email.endsWith('.jpg') || email.includes('example.com') || email.includes('wixpress.com')) {
      continue;
    }
    if (!allEmailsMap.has(email)) {
      let label = 'General Inquiries';
      if (email.startsWith('sales')) label = 'Sales Department';
      else if (email.startsWith('hr') || email.startsWith('careers')) label = 'Human Resources';
      else if (email.startsWith('admin')) label = 'Administration';
      else if (email.startsWith('procurement') || email.startsWith('purchase')) label = 'Procurement Desk';
      else if (email.startsWith('director') || email.startsWith('founder') || email.startsWith('ceo')) label = 'Executive Office';

      allEmailsMap.set(email, { email, source: 'WEBSITE', label });
    }
  }

  // 3. Comprehensive Phone Extraction & Contextual Labeling
  const allPhonesMap = new Map<string, LabeledContactPhone>();
  const seenPhoneDigitKeys = new Set<string>();
  const rawNumberCandidates: string[] = [];
  if (candidate.phone) rawNumberCandidates.push(decodeHtmlEntities(candidate.phone));
  for (const page of websitePages) {
    rawNumberCandidates.push(...page.telLinks.map(decodeHtmlEntities));
  }

  // Regex extraction from body text (Indian landlines and 10-digit mobiles)
  const phoneTextMatches = combinedText.match(/(?:(?:\+91|0)?[6-9]\d{9}|079[- ]?\d{6,8}|026\d[- ]?\d{6,8})/g) || [];
  rawNumberCandidates.push(...phoneTextMatches.map(decodeHtmlEntities));

  for (const rawNum of rawNumberCandidates) {
    const cleanInput = decodeHtmlEntities(rawNum);
    const cleanDigits = cleanInput.replace(/\D/g, '');
    if (cleanDigits.length < 8 || cleanDigits.length > 13) continue;

    const normalized = normalizeIndianPhone(cleanInput);
    const digitsOnly = normalized.replace(/\D/g, '');
    const canonicalKey = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

    if (!canonicalKey || seenPhoneDigitKeys.has(canonicalKey)) continue;
    seenPhoneDigitKeys.add(canonicalKey);

    let type: LabeledContactPhone['type'] = 'UNKNOWN';

    if (
      normalized.startsWith('079') ||
      cleanInput.startsWith('079') ||
      cleanDigits.startsWith('079') ||
      cleanInput.startsWith('+91 79') ||
      /^(?:0(?:261|265|281|22|11|80|20|40))/.test(normalized)
    ) {
      type = 'LANDLINE';
    } else if (cleanDigits.length >= 10 && /^[6-9]/.test(cleanDigits)) {
      type = 'MOBILE';
    }

    allPhonesMap.set(normalized, {
      number: normalized,
      label: '',
      type,
      source: candidate.phone === rawNum ? 'GOOGLE_MAPS' : 'WEBSITE',
      isVerifiedDirect: false,
    });
  }

  // Check if any contact details exist at all
  if (isQualified && allPhonesMap.size === 0 && allEmailsMap.size === 0 && !candidate.phone) {
    isQualified = false;
    rejectionReason = 'REJECTED_NO_CONTACT_FOUND';
  }

  // 4. LinkedIn Profiles Extraction
  const allLinkedInUrls = dossier.linkedinUrls || [];
  let companyLinkedInUrl: string | null = null;
  let companyVanityName: string | null = null;
  const executiveLinkedInUrls: string[] = [];

  for (const li of allLinkedInUrls) {
    if (li.includes('/company/')) {
      if (!companyLinkedInUrl) {
        companyLinkedInUrl = li;
        const vMatch = li.match(/\/company\/([^/?#]+)/i);
        if (vMatch) companyVanityName = vMatch[1];
      }
    } else if (li.includes('/in/')) {
      if (!executiveLinkedInUrls.includes(li)) {
        executiveLinkedInUrls.push(li);
      }
    }
  }

  // 5. Decision Maker Harvesting & Multi-Touch Reconciliation
  const decisionMakers: DecisionMakerEntry[] = [];

  // Pattern A: Name, Title (e.g. Parth Shah, Co-Founder)
  const nameTitlePattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*[,|:\-·]\s*(Managing Director|Executive Director|Whole[\s-]Time Director|Co[\s-]Founder|Founder|Chief Executive Officer|CEO|Director|Managing Partner)\b/gi;
  let match;
  while ((match = nameTitlePattern.exec(combinedText)) !== null) {
    const name = cleanHumanName(match[1]);
    const title = match[2].trim();
    if (isValidHumanName(name) && !decisionMakers.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
      decisionMakers.push({
        name,
        title,
        source: 'WEBSITE_LEADERSHIP',
        verifiedSources: ['OFFICIAL_WEBSITE'],
        isPrimary: false,
      });
    }
  }

  // Pattern B: Title: Name (e.g. Managing Director: Amit Shah)
  const titleNamePattern = /\b(Managing Director|Executive Director|Whole[\s-]Time Director|Co[\s-]Founder|Founder|Chief Executive Officer|CEO|Director|Managing Partner)\s*[:·\-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/gi;
  while ((match = titleNamePattern.exec(combinedText)) !== null) {
    const title = match[1].trim();
    const name = cleanHumanName(match[2]);
    if (isValidHumanName(name) && !decisionMakers.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
      decisionMakers.push({
        name,
        title,
        source: 'WEBSITE_LEADERSHIP',
        verifiedSources: ['OFFICIAL_WEBSITE'],
        isPrimary: false,
      });
    }
  }

  // Cross-Reconcile Website Leadership with MCA Registered Directors
  let reconciledMcaCount = 0;
  for (const dm of decisionMakers) {
    const matchedMca = matchDirectorAgainstMca(dm.name, mcaDirectors);
    if (matchedMca) {
      dm.din = matchedMca.din;
      dm.legalName = matchedMca.legalName;
      if (!dm.verifiedSources) dm.verifiedSources = ['OFFICIAL_WEBSITE'];
      if (!dm.verifiedSources.includes('MCA21_ROC')) dm.verifiedSources.push('MCA21_ROC');
      reconciledMcaCount++;
    }

    // Match LinkedIn Personal Profiles
    const nameSlug = dm.name.toLowerCase().replace(/[^a-z]/g, '');
    const matchedLi = executiveLinkedInUrls.find((url) => {
      const uSlug = url.toLowerCase().replace(/[^a-z]/g, '');
      return uSlug.includes(nameSlug);
    });
    if (matchedLi) {
      dm.linkedinUrl = matchedLi;
      if (!dm.verifiedSources) dm.verifiedSources = [];
      if (!dm.verifiedSources.includes('LINKEDIN')) dm.verifiedSources.push('LINKEDIN');
    }
  }

  // If website had no team page, seed decision makers directly from MCA Registered Directors
  if (decisionMakers.length === 0 && mcaDirectors.length > 0) {
    for (const mcaDir of mcaDirectors.slice(0, 5)) {
      decisionMakers.push({
        name: mcaDir.name,
        legalName: mcaDir.name,
        title: 'Director (MCA21 Registered)',
        din: mcaDir.din,
        source: 'MCA21_ROC',
        verifiedSources: ['MCA21_ROC'],
        isPrimary: false,
      });
      reconciledMcaCount++;
    }
  }

  // Hierarchy Sorting: Multi-touch verified first, then highest executive titles
  decisionMakers.sort((a, b) => {
    const aSources = a.verifiedSources?.length || 1;
    const bSources = b.verifiedSources?.length || 1;
    if (bSources !== aSources) return bSources - aSources;

    const rank = (t: string) => {
      const tl = t.toLowerCase();
      if (tl.includes('founder') || tl.includes('ceo') || tl.includes('managing director')) return 1;
      if (tl.includes('executive director') || tl.includes('managing partner')) return 2;
      return 3;
    };
    return rank(a.title) - rank(b.title);
  });

  if (decisionMakers.length > 0) {
    decisionMakers[0].isPrimary = true;
  }

  // 6. Primary Decision Maker Selection (Names and Titles separated from Phone Numbers)
  let primaryDecisionMaker: PrimaryDecisionMakerSummary | null = null;
  const firstDM = decisionMakers[0];

  if (firstDM) {
    primaryDecisionMaker = {
      name: firstDM.name,
      legalName: firstDM.legalName,
      title: firstDM.title,
      din: firstDM.din || null,
      phone: null,
      isDirectVerified: false,
      verifiedSources: firstDM.verifiedSources,
      badgeLabel: firstDM.din ? 'MCA21 Registered Director' : 'Corporate Leadership',
    };
  }

  // 7. LinkedIn Intelligence Profile
  const linkedInExecutiveProfiles: Array<{ name: string; profileUrl: string; title?: string }> = [];
  for (const dm of decisionMakers) {
    if (dm.linkedinUrl) {
      linkedInExecutiveProfiles.push({
        name: dm.name,
        profileUrl: dm.linkedinUrl,
        title: dm.title,
      });
    }
  }

  const linkedInIntel: LinkedInIntelSummary = {
    companyUrl: companyLinkedInUrl,
    vanityName: companyVanityName,
    executiveProfiles: linkedInExecutiveProfiles,
    verifiedPresence: Boolean(companyLinkedInUrl || linkedInExecutiveProfiles.length > 0),
  };

  // 8. Multi-Touch Audit Record
  const touchpointsCompleted: string[] = ['GOOGLE_MAPS'];
  if (websitePages.length > 0) touchpointsCompleted.push('OFFICIAL_WEBSITE');
  if (mcaIntelData || mcaDirectors.length > 0) touchpointsCompleted.push('MCA21_ROC');
  if (companyLinkedInUrl || executiveLinkedInUrls.length > 0) touchpointsCompleted.push('LINKEDIN');

  const multiTouchAudit: MultiTouchAuditRecord = {
    touchpointsCompleted,
    mapsStep: {
      found: true,
      brandName: candidate.companyName,
      address: candidate.address,
      phone: candidate.phone,
      hasWebsite: Boolean(candidate.website),
    },
    websiteStep: {
      crawled: websitePages.length > 0,
      pagesCount: websitePages.length,
      legalEntityName: dossier.legalEntityName || null,
      emailsCount: allEmailsMap.size,
      phonesCount: allPhonesMap.size,
      linkedInFound: Boolean(companyLinkedInUrl),
    },
    mcaStep: {
      queriedEntity: dossier.legalEntityName || candidate.companyName,
      cin: mcaIntelData?.cin || null,
      status: mcaIntelData?.status || null,
      paidUpCapital: mcaIntelData?.paidUpCapital || null,
      registeredDirectorsCount: mcaDirectors.length,
      reconciledDirectorsCount: reconciledMcaCount,
    },
    linkedInStep: {
      companyUrl: companyLinkedInUrl,
      executiveProfilesCount: executiveLinkedInUrls.length,
    },
    reconciliationSummary: `Multi-Touch Verified across ${touchpointsCompleted.join(', ')}. ${reconciledMcaCount} MCA registered directors matched with government DINs.`,
  };

  // 8. Cold-Call Pitch Hook Generation (Segment Tailored)
  let pitchHook = `Hello, I am calling from D'furn Modular Systems regarding commercial modular furniture requirements in ${requestedArea}.`;
  if (segment === 'COMM-IND') {
    pitchHook = primaryDecisionMaker?.name
      ? `Hello, could you connect me with Mr. ${primaryDecisionMaker.name}? I am calling from D'furn Modular Systems regarding factory staff lockers and canteen dining tables for your plant in ${requestedArea}.`
      : `Hello, I am calling from D'furn Modular Systems regarding factory-direct heavy-duty staff lockers and canteen tables for your facility in ${requestedArea}.`;
  } else if (segment === 'COMM-EDUC') {
    pitchHook = primaryDecisionMaker?.name
      ? `Hello, could you connect me with Mr. ${primaryDecisionMaker.name}? I am calling from D'furn Modular Systems regarding student dual-desks and library racks for your campus in ${requestedArea}.`
      : `Hello, I am calling from D'furn Modular Systems regarding student desks and library book storage for your educational institute in ${requestedArea}.`;
  } else if (segment === 'COMM-HOSP') {
    pitchHook = primaryDecisionMaker?.name
      ? `Hello, could you connect me with Dr. or Mr. ${primaryDecisionMaker.name}? I am calling from D'furn Modular Systems regarding consultation desks and nurse station counters in ${requestedArea}.`
      : `Hello, I am calling from D'furn Modular Systems regarding hospital consultation desks, waiting area chairs, and laboratory benches in ${requestedArea}.`;
  } else if (segment === 'COMM-HOST') {
    pitchHook = primaryDecisionMaker?.name
      ? `Hello, could you connect me with Mr. ${primaryDecisionMaker.name}? I am calling from D'furn Modular Systems regarding commercial metal bunk beds and study tables for your hostel in ${requestedArea}.`
      : `Hello, I am calling from D'furn Modular Systems regarding commercial bunk beds and student wardrobes for your hostel accommodation in ${requestedArea}.`;
  } else if (segment === 'HOSP-FURN') {
    pitchHook = primaryDecisionMaker?.name
      ? `Hello, could you connect me with Mr. ${primaryDecisionMaker.name}? I am calling from D'furn Modular Systems regarding hotel room bed bases, luggage racks, and media consoles in ${requestedArea}.`
      : `Hello, I am calling from D'furn Modular Systems regarding hotel guestroom furniture, luggage racks, and reception panels in ${requestedArea}.`;
  } else {
    pitchHook = primaryDecisionMaker?.name
      ? `Hello, could you connect me with Mr. ${primaryDecisionMaker.name}? I am calling from D'furn Modular Systems regarding your office workstations in ${requestedArea}.`
      : `Hello, I am calling from D'furn Modular Systems regarding your office workstations in ${requestedArea}. We manufacture factory-direct ergonomic linear desking in Ahmedabad.`;
  }

  const primaryPhone = Array.from(allPhonesMap.values())[0]?.number || candidate.phone || null;
  const primaryEmail = Array.from(allEmailsMap.values())[0]?.email || null;

  const scaleSummary = extractScaleSummary(combinedText, categoryKey);
  const officeSqFt = extractVerifiedOfficeSqFt(combinedText);
  const notableProjects = extractNotableProjects(websitePages);
  const businessOverview = extractBusinessOverview(websitePages, candidate.companyName);

  return {
    companyName: candidate.companyName,
    normalizedName: normalizeFuzzyName(candidate.companyName),
    category: categoryKey,
    commercialFit: isQualified ? 'COMMERCIAL_EXCLUSIVE' : 'RESIDENTIAL_ONLY',
    qualityScore: isQualified
      ? (primaryDecisionMaker?.din ? 95 : 88)
      : 20,
    leadTier: isQualified ? (primaryDecisionMaker?.din ? 'A+' : 'A') : 'B',
    icpVerdictReason: isQualified
      ? `Verified ${catConfig.label} account in ${requestedArea} with confirmed physical operations.`
      : `Disqualified: ${rejectionReason || 'Fails commercial B2B criteria'}`,
    phone: primaryPhone,
    whatsappPhone: Array.from(allPhonesMap.values()).find((p) => p.type === 'WHATSAPP')?.number || primaryPhone,
    email: primaryEmail,
    address: candidate.address,
    city: 'Ahmedabad',
    website: candidate.website,
    mapsUrl: candidate.mapsUrl,
    allLabeledPhones: Array.from(allPhonesMap.values()),
    allEmails: Array.from(allEmailsMap.values()),
    decisionMakers,
    primaryDecisionMaker,
    mcaIntel: mcaIntelData || null,
    companyLinkedInUrl,
    linkedInIntel,
    legalEntityName: dossier.legalEntityName || mcaIntelData?.legalEntityName || null,
    multiTouchAudit,
    pitchHook,
    scaleSummary: scaleSummary || undefined,
    officeSqFt,
    notableProjects,
    businessOverview: businessOverview || undefined,
    segment,
    rawIntelligence: {
      harvestedPageCount: websitePages.length,
      extractedPhoneCount: allPhonesMap.size,
      extractedEmailCount: allEmailsMap.size,
      hasDirectDecisionMakerMobile: false,
      multiTouchAudit,
      linkedInIntel,
      scaleSummary: scaleSummary || undefined,
      notableProjects,
    },
    isQualified,
    rejectionReason,
  };
}
