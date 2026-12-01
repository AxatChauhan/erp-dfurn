/**
 * D'furn Lead Engine - Production Scraper & Auto-Enrichment Runner
 * Zero Docker · Zero SaaS Fees · Strictly zero em dashes.
 */

import { chromium, type Browser } from '@playwright/test';
import { prisma } from '@/lib/prisma';
import { SCRAPER_CONFIG } from './config';
import { setupResourceBlocking, autoEnrichLead, sanitizeMapsWebsiteUrl, normalizeIndianPhone } from './enricher';
import { computeLeadScore } from './scorer';
import { unregisterActiveRun } from './mutex';

const B2C_BLOCKLIST_REGEX = /\b(showroom|clothing|apparel|boutique|jewellers|bakery|restaurant|cafe|salon|beauty parlour|spa|gym|2bhk|3bhk|4bhk|modular kitchen|home decor store|mattress store|curtain shop|kirana)\b/i;

function normalizeFuzzyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|co\.?|&|the|and|ahmedabad|gujarat)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
}

export interface CrawlerJobInput {
  jobId: string;
  category: string;
  zone: string;
  query: string;
  targetLimit: number;
  assignedToId?: string | null;
  signal?: AbortSignal;
}

export async function executeDiscoveryJob(input: CrawlerJobInput): Promise<void> {
  const { jobId, category, query, targetLimit, assignedToId, signal } = input;
  let browser: Browser | null = null;

  try {
    // 1. Mark job as PROCESSING
    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        status: 'PROCESSING',
        progress: 5,
        statusMessage: `Launching headless discovery browser for "${query}"...`,
        startedAt: new Date(),
      },
    });

    if (signal?.aborted) throw new Error('ABORTED_BY_USER');

    // 2. Launch Chromium
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      viewport: SCRAPER_CONFIG.viewport,
    });

    const page = await context.newPage();
    await setupResourceBlocking(page);

    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        progress: 15,
        statusMessage: 'Scanning Google Maps commercial corridors...',
      },
    });

    const isPriorityCorpOrIt =
      category === 'CORPORATE_OFFICE' || category === 'IT_TECH' || category === 'TOWER_SWEEP';
    const queryList = [query];
    if (isPriorityCorpOrIt && input.zone) {
      const companion =
        category === 'IT_TECH'
          ? `SaaS software product companies ${input.zone} Ahmedabad`
          : `corporate headquarters enterprise offices ${input.zone} Ahmedabad`;
      if (companion.toLowerCase() !== query.toLowerCase()) {
        queryList.push(companion);
      }
    }

    const rawListings: Array<{
      companyName: string;
      mapsUrl: string;
      website: string | null;
      rating: number;
      reviewCount: number;
      phone: string | null;
      address: string | null;
    }> = [];

    for (let qIdx = 0; qIdx < queryList.length; qIdx++) {
      if (signal?.aborted) throw new Error('ABORTED_BY_USER');
      const currentQuery = queryList[qIdx];
      const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(currentQuery)}?hl=en`;
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: SCRAPER_CONFIG.pageTimeoutMs });
      await page.waitForTimeout(2500);

      if (signal?.aborted) throw new Error('ABORTED_BY_USER');

      if (qIdx === 0) {
        const consentBtn = await page.$('button[aria-label*="Accept all"], button[aria-label*="Agree"]');
        if (consentBtn) {
          await consentBtn.click();
          await page.waitForTimeout(1000);
        }
      }

      const feed = await page.$('div[role="feed"]');
      if (!feed) {
        if (qIdx === 0 && queryList.length === 1) {
          throw new Error('Google Maps feed element not found. Search query returned no feed.');
        }
        continue;
      }

      // Scroll to collect target listings
      let previousCount = 0;
      let unchangedRounds = 0;
      const maxScrolls = Math.min(12, Math.ceil(targetLimit / 3) + 2);

      for (let scroll = 0; scroll < maxScrolls; scroll++) {
        if (signal?.aborted) throw new Error('ABORTED_BY_USER');

        const links = await page.$$('a[href*="/maps/place/"]');
        if (links.length >= targetLimit) break;

        if (links.length === previousCount) {
          unchangedRounds++;
          if (unchangedRounds >= 3) break;
        } else {
          unchangedRounds = 0;
        }

        previousCount = links.length;
        await page.evaluate((el) => el.scrollBy(0, 1600), feed);
        await page.waitForTimeout(SCRAPER_CONFIG.scrollStepDelayMs);
      }

      const batchListings = await page.evaluate(() => {
        const feedEl = document.querySelector('div[role="feed"]');
        if (!feedEl) return [];

        const cards = feedEl.querySelectorAll('div[jsaction*="mouseover"]');
        const results: Array<{
          companyName: string;
          mapsUrl: string;
          website: string | null;
          rating: number;
          reviewCount: number;
          phone: string | null;
          address: string | null;
        }> = [];

        cards.forEach((card) => {
          const link = card.querySelector('a[href*="/maps/place/"]');
          if (!link) return;

          const companyName = (link.getAttribute('aria-label') || link.textContent || '').trim();
          const mapsUrl = link.getAttribute('href') || '';
          if (!companyName || !mapsUrl) return;

          const webEl = card.querySelector('a[data-value="Website"], a[aria-label*="website" i]');
          const website = webEl ? webEl.getAttribute('href') : null;

          let phone: string | null = null;
          const phoneMatch = card.textContent?.match(/(?<![\d.])(?:0?79[\s-]?\d{4}[\s-]?\d{4}|(?:\+91|0)[\s-]?[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{4}[\s-]?\d{5})(?![\d])/);
          if (phoneMatch) phone = phoneMatch[0].trim();

          let rating = 0;
          let reviewCount = 0;
          const ratingEl = card.querySelector('span[role="img"][aria-label*="star" i], span.MW4etd');
          if (ratingEl) {
            const aria = ratingEl.getAttribute('aria-label') || ratingEl.textContent || '';
            const rMatch = aria.match(/([0-9]\.[0-9]|[0-9])/);
            if (rMatch) rating = parseFloat(rMatch[1]);
          }

          const reviewEl = card.querySelector('span[aria-label*="review" i], span.UY7F9');
          if (reviewEl) {
            const countMatch = (reviewEl.getAttribute('aria-label') || reviewEl.textContent || '').match(/([0-9,]+)/);
            if (countMatch) reviewCount = parseInt(countMatch[1].replace(/,/g, ''), 10);
          }

          const allText = card.textContent || '';
          const addrMatch = allText.match(/(?:Road|Marg|Highway|Bhavan|Square|Complex|Tower|Plaza|Floor|Ahmedabad|Gandhinagar)[^·\n]+/i);
          const address = addrMatch ? addrMatch[0].trim() : null;

          results.push({ companyName, mapsUrl, website, rating, reviewCount, phone, address });
        });

        return results;
      });

      rawListings.push(...batchListings);
      if (rawListings.length >= targetLimit * 1.5) break;
    }

    // Deduplicate discovered results within the batch + enforce strict B2B filter + hydrate missing card details
    const seen = new Set<string>();
    const uniqueListings = rawListings
      .map((item) => ({ ...item, website: sanitizeMapsWebsiteUrl(item.website) }))
      .filter((item) => {
        if (B2C_BLOCKLIST_REGEX.test(item.companyName)) return false;
        const fuzzy = normalizeFuzzyName(item.companyName);
        const key = item.mapsUrl || fuzzy;
        if (seen.has(key) || (fuzzy && seen.has(`name:${fuzzy}`))) return false;
        seen.add(key);
        if (fuzzy) seen.add(`name:${fuzzy}`);
        return true;
      })
      .slice(0, targetLimit);

    // Click into Google Maps drawer when feed card omitted phone or website
    for (const listing of uniqueListings) {
      if (signal?.aborted) break;
      if (listing.phone && listing.website && listing.address) continue;
      if (!listing.mapsUrl) continue;
      try {
        const cardLink = await page.$(`a[href="${listing.mapsUrl.replace(/"/g, '\\"')}"]`);
        if (cardLink) {
          await cardLink.click();
          await page.waitForTimeout(650);
          const detail = await page.evaluate(() => {
            const pBtn = document.querySelector('button[data-item-id*="phone:"], [aria-label*="Phone:" i]');
            const dId = pBtn?.getAttribute('data-item-id') || '';
            const phone = dId.includes('phone:tel:')
              ? dId.split('phone:tel:')[1].trim()
              : (pBtn?.getAttribute('aria-label') || pBtn?.textContent || '').replace(/^Phone:\s*/i, '').trim();
            const wEl = document.querySelector('a[data-item-id="authority"], a[aria-label*="website" i]');
            const website = wEl?.getAttribute('href') || '';
            const aBtn = document.querySelector('button[data-item-id="address"]');
            const address = (aBtn?.getAttribute('aria-label') || aBtn?.textContent || '').replace(/^Address:\s*/i, '').trim();
            return { phone, website, address };
          });
          if (!listing.phone && detail.phone) listing.phone = detail.phone;
          if (!listing.website && detail.website) listing.website = sanitizeMapsWebsiteUrl(detail.website);
          if (!listing.address && detail.address) listing.address = detail.address;
        }
      } catch {}
    }

    // Close Maps page to free memory
    await page.close();

    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        totalDiscovered: uniqueListings.length,
        progress: 25,
        statusMessage: `Discovered ${uniqueListings.length} candidate companies. Auto-enriching decision makers...`,
      },
    });

    // 3. Process & Auto-Enrich Each Listing (Streamed Atomic Persistence)
    let commercialCount = 0;
    let discardedCount = 0;
    const currentYear = new Date().getFullYear();

    for (let i = 0; i < uniqueListings.length; i++) {
      if (signal?.aborted) throw new Error('ABORTED_BY_USER');

      const listing = uniqueListings[i];
      const stepPct = Math.round(25 + ((i + 1) / uniqueListings.length) * 70);

      await prisma.leadGenerationJob.update({
        where: { id: jobId },
        data: {
          progress: stepPct,
          statusMessage: `Auto-enriching ${i + 1}/${uniqueListings.length}: "${listing.companyName}"...`,
        },
      });

      // Auto-Enrich website & subpages for Decision Makers, emails, WhatsApp
      const enrichment = await autoEnrichLead(
        context,
        listing.website,
        category,
        listing.phone
      );

      // Compute 5D score and lead tier (giving CORPORATE_OFFICE & IT_TECH priority boost)
      const scoring = computeLeadScore(
        enrichment,
        listing.rating,
        listing.reviewCount,
        !!listing.website,
        category
      );

      if (enrichment.commercialFit === 'COMMERCIAL_EXCLUSIVE' || enrichment.commercialFit === 'MIXED') {
        commercialCount++;
      } else {
        discardedCount++;
      }

      // Check cross-system deduplication against existing LeadEngineItem (Maps URL, phones, or normalized phone)
      const normPhones = normalizeIndianPhone(listing.phone);
      const bestPhone = enrichment.phone || normPhones.phone;
      const existingLead = await prisma.leadEngineItem.findFirst({
        where: {
          OR: [
            { mapsUrl: listing.mapsUrl },
            ...(bestPhone ? [{ phone: bestPhone }] : []),
            ...(enrichment.whatsappPhone ? [{ whatsappPhone: enrichment.whatsappPhone }] : []),
          ],
        },
      });

      if (existingLead) {
        // Update existing record with fresh enriched data
        await prisma.leadEngineItem.update({
          where: { id: existingLead.id },
          data: {
            contactPerson: enrichment.contactPerson || existingLead.contactPerson,
            email: enrichment.email || existingLead.email,
            phone: bestPhone || existingLead.phone,
            whatsappPhone: enrichment.whatsappPhone || existingLead.whatsappPhone,
            qualityScore: Math.max(existingLead.qualityScore, scoring.qualityScore),
            leadTier: scoring.leadTier,
            commercialKeywords: Array.from(new Set([...existingLead.commercialKeywords, ...enrichment.commercialKeywordsFound])),
            socialLinks: { ...(existingLead.socialLinks as object || {}), ...enrichment.socialLinks },
            enrichmentLog: enrichment.enrichmentLog,
            // If lead was unassigned and job has an assigned employee, assign it
            ...(assignedToId && !existingLead.assignedToId ? { assignedToId } : {}),
          },
        });
      } else {
        // Create new atomic LeadEngineItem
        const leadCount = await prisma.leadEngineItem.count();
        const leadCode = `DF-LEAD-${currentYear}-${String(leadCount + 1).padStart(5, '0')}`;

        await prisma.leadEngineItem.create({
          data: {
            leadCode,
            jobId,
            companyName: listing.companyName,
            category,
            contactPerson: enrichment.contactPerson,
            phone: bestPhone,
            whatsappPhone: enrichment.whatsappPhone,
            email: enrichment.email,
            website: listing.website,
            mapsUrl: listing.mapsUrl,
            address: listing.address,
            city: input.zone || 'Ahmedabad',
            commercialFit: enrichment.commercialFit,
            qualityScore: scoring.qualityScore,
            leadTier: scoring.leadTier,
            commercialKeywords: enrichment.commercialKeywordsFound,
            socialLinks: enrichment.socialLinks,
            enrichmentLog: enrichment.enrichmentLog,
            status: 'NEW',
            assignedToId: assignedToId || null,
          },
        });
      }
    }

    // 4. Mark Job as COMPLETED
    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        status: 'COMPLETED',
        progress: 100,
        commercialCount,
        discardedCount,
        statusMessage: `Discovery completed successfully · ${commercialCount} high-fit accounts auto-enriched.`,
        completedAt: new Date(),
      },
    });
  } catch (err: any) {
    const isAborted = err.message === 'ABORTED_BY_USER' || signal?.aborted;
    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        status: isAborted ? 'ABORTED' : 'FAILED',
        progress: isAborted ? 100 : 0,
        statusMessage: isAborted ? 'Discovery run was stopped by admin.' : `Execution error: ${err.message}`,
        errorMessage: isAborted ? null : err.message,
        completedAt: new Date(),
      },
    });
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    unregisterActiveRun(jobId);
  }
}
