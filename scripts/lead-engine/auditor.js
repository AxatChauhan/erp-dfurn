/**
 * D'furn Lead Engine - Website Portfolio Auditor
 * Inspects studio websites to detect commercial fit vs residential decorators.
 * Strictly zero em dashes.
 */

const { chromium } = require('@playwright/test');
const config = require('./config');

/**
 * Audits a single studio website to classify commercial fit and extract specifier intelligence.
 * @param {import('@playwright/test').BrowserContext} context
 * @param {string} websiteUrl
 * @returns {Promise<Object>}
 */
async function auditWebsite(context, websiteUrl) {
  if (!websiteUrl || !websiteUrl.startsWith('http')) {
    return {
      hasWebsite: false,
      commercialFit: 'No Website Available',
      isCommercial: false,
      email: null,
      principalArchitect: null,
      commercialKeywordsFound: [],
      residentialKeywordsFound: [],
      auditNotes: 'No website URL provided.'
    };
  }

  const page = await context.newPage();
  try {
    // Navigate with strict timeout guard
    const response = await page.goto(websiteUrl, {
      waitUntil: 'domcontentloaded',
      timeout: config.auditor.timeoutMs
    });

    if (!response || !response.ok()) {
      await page.close();
      return {
        hasWebsite: true,
        commercialFit: 'Website Unreachable',
        isCommercial: false,
        email: null,
        principalArchitect: null,
        commercialKeywordsFound: [],
        residentialKeywordsFound: [],
        auditNotes: `HTTP status: ${response ? response.status() : 'No response'}`
      };
    }

    await page.waitForTimeout(1500);

    const auditData = await page.evaluate((cfg) => {
      const text = (document.body ? document.body.innerText : '').toLowerCase();
      const rawText = document.body ? document.body.innerText : '';
      const title = document.title || '';
      const metaDescEl = document.querySelector('meta[name="description"]');
      const metaDesc = metaDescEl ? metaDescEl.getAttribute('content') || '' : '';

      // 1. Keyword Scanning
      const commercialMatches = cfg.commercialKeywords.filter(kw => text.includes(kw));
      const residentialMatches = cfg.residentialKeywords.filter(kw => text.includes(kw));

      // 2. Email Extraction
      const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
      const mailtoLinks = Array.from(document.querySelectorAll('a[href^="mailto:"]'))
        .map(a => a.href.replace(/^mailto:/i, '').split('?')[0].trim().toLowerCase());
      
      const foundInText = (rawText.match(emailRegex) || []).map(e => e.toLowerCase());
      const allEmails = Array.from(new Set([...mailtoLinks, ...foundInText]))
        .filter(e => !e.endsWith('.png') && !e.endsWith('.jpg') && !e.includes('example.com') && !e.includes('sentry.io'));
      
      // Filter out generic domain emails if direct contact exists
      const directEmail = allEmails.find(e => !e.startsWith('info@') && !e.startsWith('contact@')) || allEmails[0] || null;

      // 3. Social & LinkedIn Extraction
      const linkedInLink = Array.from(document.querySelectorAll('a[href*="linkedin.com"]'))
        .map(a => a.href)
        .find(h => h.includes('/in/') || h.includes('/company/')) || null;

      // 4. Principal Architect Detection
      let principalName = null;
      const architectPatterns = [
        /(?:Ar\.|Architect)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/g,
        /(?:Founder|Principal|Director|Managing Partner)\s*[:–-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/gi
      ];

      for (const pattern of architectPatterns) {
        const match = pattern.exec(rawText);
        if (match && match[1]) {
          const candidate = match[1].trim();
          if (candidate.length > 4 && candidate.length < 35 && !candidate.toLowerCase().includes('interior')) {
            principalName = candidate;
            break;
          }
        }
      }

      return {
        pageTitle: title,
        metaDescription: metaDesc,
        commercialMatches,
        residentialMatches,
        email: directEmail,
        allEmails,
        linkedInUrl: linkedInLink,
        principalArchitect: principalName
      };
    }, config.auditor);

    await page.close();

    // Classification Logic
    const commCount = auditData.commercialMatches.length;
    const resCount = auditData.residentialMatches.length;

    let commercialFit = 'Commercial Workplace';
    let isCommercial = true;

    if (commCount >= 4 && resCount <= 2) {
      commercialFit = 'Commercial Workplace Specialist';
    } else if (commCount >= 2 && resCount >= 2) {
      commercialFit = 'Mixed Commercial & Residential';
    } else if (commCount === 0 && resCount >= 3) {
      commercialFit = 'Pure Residential';
      isCommercial = false;
    } else if (commCount > 0) {
      commercialFit = 'Turnkey Commercial';
    } else {
      commercialFit = 'General Interior Studio';
    }

    return {
      hasWebsite: true,
      commercialFit,
      isCommercial,
      email: auditData.email,
      allEmails: auditData.allEmails,
      linkedInUrl: auditData.linkedInUrl,
      principalArchitect: auditData.principalArchitect,
      commercialKeywordsFound: auditData.commercialMatches,
      residentialKeywordsFound: auditData.residentialMatches,
      pageTitle: auditData.pageTitle,
      metaDescription: auditData.metaDescription,
      auditNotes: `Found ${commCount} commercial tags, ${resCount} residential tags.`
    };

  } catch (err) {
    try { await page.close(); } catch (_) {}
    return {
      hasWebsite: true,
      commercialFit: 'Audit Timeout',
      isCommercial: true, // Default to true so we do not discard without inspection
      email: null,
      principalArchitect: null,
      commercialKeywordsFound: [],
      residentialKeywordsFound: [],
      auditNotes: `Audit timed out or failed: ${err.message}`
    };
  }
}

/**
 * Batch audits an array of scraped studio leads.
 * @param {Array<Object>} studios
 * @returns {Promise<Array<Object>>}
 */
async function auditStudiosBatch(studios) {
  console.log(`\n[AUDITOR] Starting website portfolio audits for ${studios.length} studios...`);
  
  const browser = await chromium.launch({
    channel: config.scraper.browserChannel,
    headless: true
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 }
  });

  const enriched = [];
  for (let i = 0; i < studios.length; i++) {
    const studio = studios[i];
    console.log(`[AUDITOR] [${i + 1}/${studios.length}] Auditing: ${studio.studioName} (${studio.website || 'No website'})`);
    
    const auditResult = await auditWebsite(context, studio.website);
    enriched.push({
      ...studio,
      audit: auditResult
    });
  }

  await browser.close();
  console.log(`[AUDITOR] Completed batch audit of ${enriched.length} studios.`);
  return enriched;
}

module.exports = { auditWebsite, auditStudiosBatch };
