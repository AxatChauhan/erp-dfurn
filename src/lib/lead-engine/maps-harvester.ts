/**
 * D'furn Lead Scout - Google Maps Zero-Cost Harvester
 * Network Response Interception + Consent Cookie Bypass
 * Strictly zero em dashes.
 */

import fs from 'node:fs';
import path from 'node:path';
import type { DiscoveredCandidate } from './types';

const CONSENT_COOKIES = [
  { name: 'CONSENT', value: 'YES+cb.20210720-07-p0.en+FX+410', domain: '.google.com', path: '/' },
  { name: 'SOCS', value: 'CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg', domain: '.google.com', path: '/' },
];

async function launchDiscoveryBrowser(): Promise<any> {
  const { chromium } = await import('playwright-core');
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_VERSION);

  if (isServerless) {
    const sparticuzModule: any = await import('@sparticuz/chromium');
    const sparticuz = sparticuzModule.default || sparticuzModule;
    if (typeof sparticuz.setGraphicsMode === 'function') {
      sparticuz.setGraphicsMode(false);
    }

    const binDir = path.join(process.cwd(), 'node_modules', '@sparticuz', 'chromium', 'bin');
    const executablePath = fs.existsSync(binDir)
      ? await sparticuz.executablePath(binDir)
      : await sparticuz.executablePath();

    return chromium.launch({
      executablePath,
      headless: true,
      args: [
        ...(Array.isArray(sparticuz.args) ? sparticuz.args : []),
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });
  }

  return chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
}

export async function harvestMapsCandidates(options: {
  query: string;
  maxCandidates?: number;
  signal?: AbortSignal;
  onProgress?: (count: number) => void;
}): Promise<DiscoveredCandidate[]> {
  const { query, maxCandidates = 40, signal, onProgress } = options;
  let browser: any = null;
  const candidates: Map<string, DiscoveredCandidate> = new Map();

  try {
    browser = await launchDiscoveryBrowser();

    const context: any = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 900 },
    });

    // Inject bypass cookies for zero consent interstitials
    await context.addCookies(CONSENT_COOKIES);

    const page: any = await context.newPage();

    // Block heavy media for high speed
    await page.route('**/*', (route: any) => {
      const type = route.request().resourceType();
      if (['image', 'media', 'font'].includes(type)) {
        return route.abort();
      }
      return route.continue();
    });

    // Listen to Google Maps network responses for direct structured place entities
    page.on('response', async (res: any) => {
      const url = res.url();
      if (url.includes('/search?') && url.includes('tbm=map')) {
        try {
          const rawText = await res.text();
          // Google Maps responses begin with )]}'\n
          const cleanJson = rawText.replace(/^\)]\}'\s*/, '');
          const data = JSON.parse(cleanJson);
          const placesList = data?.[0]?.[1] || [];
          for (const item of placesList) {
            const place = item?.[14];
            if (!place) continue;
            const name = place[11];
            if (!name || typeof name !== 'string') continue;
            const website = place[7]?.[0] || null;
            const phone = place[178]?.[0]?.[0] || null;
            const address = place[18] || null;
            const mapsUrl = `https://www.google.com/maps/place/?q=place_id:${place[78] || ''}`;

            if (!candidates.has(name.toLowerCase().trim())) {
              candidates.set(name.toLowerCase().trim(), {
                companyName: name.trim(),
                mapsUrl,
                address,
                phone,
                website,
                category: place[13]?.[0] || null,
              });
              if (onProgress) onProgress(candidates.size);
            }
          }
        } catch {
          // If network JSON parsing skips a chunk, DOM fallback catches it
        }
      }
    });

    const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(query)}?hl=en`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2500);

    if (signal?.aborted) throw new Error('ABORTED_BY_USER');

    const feed = await page.$('div[role="feed"]');
    if (feed) {
      let previousCount = 0;
      let unchangedRounds = 0;
      const maxScrolls = Math.max(35, Math.ceil(maxCandidates / 3));

      for (let s = 0; s < maxScrolls; s++) {
        if (signal?.aborted) throw new Error('ABORTED_BY_USER');
        if (candidates.size >= maxCandidates) break;

        // Check if reached feed end marker
        const isEnd = await page.evaluate(() => {
          const endEl = document.querySelector('div.HlvSq, div[class*="end-of-list"]');
          if (endEl) return true;
          const bodyText = document.body.innerText;
          return bodyText.includes("You've reached the end") || bodyText.includes('reached the end of the list');
        });

        if (isEnd) break;

        // DOM Fallback extraction in case network chunks were compressed
        const domBatch = await page.evaluate(() => {
          const feedEl = document.querySelector('div[role="feed"]');
          if (!feedEl) return [];
          const cards = feedEl.querySelectorAll('div[jsaction*="mouseover"]');
          const results: Array<{
            companyName: string;
            mapsUrl: string;
            address: string | null;
            phone: string | null;
            website: string | null;
          }> = [];

          cards.forEach((card) => {
            const link = card.querySelector('a[href*="/maps/place/"]');
            if (!link) return;
            const ariaLabel = link.getAttribute('aria-label');
            const mapsHref = link.getAttribute('href') || '';
            const websiteEl = card.querySelector('a[href*="http"]:not([href*="google.com"]):not([href*="/maps/"])');
            const websiteHref = websiteEl?.getAttribute('href') || null;

            // Extract phone pattern
            const text = (card as HTMLElement).innerText || '';
            const phoneMatch = text.match(/(?:(?:\+91|0)?[6-9]\d{9}|079[- ]?\d{6,8})/);

            if (ariaLabel) {
              results.push({
                companyName: ariaLabel.trim(),
                mapsUrl: mapsHref,
                address: text.split('\n')[1] || null,
                phone: phoneMatch ? phoneMatch[0] : null,
                website: websiteHref,
              });
            }
          });
          return results;
        });

        for (const item of domBatch) {
          const key = item.companyName.toLowerCase().trim();
          if (!candidates.has(key)) {
            candidates.set(key, item);
            if (onProgress) onProgress(candidates.size);
          }
        }

        if (candidates.size === previousCount) {
          unchangedRounds++;
          if (unchangedRounds >= 4) break;
        } else {
          unchangedRounds = 0;
        }

        previousCount = candidates.size;
        await page.evaluate((el: any) => el.scrollBy(0, 1800), feed);
        await page.waitForTimeout(1600);
      }
    }

    return Array.from(candidates.values());
  } catch (err: any) {
    if (err?.message === 'ABORTED_BY_USER') throw err;
    console.warn('[MAPS_HARVESTER] Search completed with notice:', err?.message);
    if (!browser && candidates.size === 0) {
      throw err;
    }
    return Array.from(candidates.values());
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
