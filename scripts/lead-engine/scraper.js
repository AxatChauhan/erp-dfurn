/**
 * D'furn Lead Engine - Google Maps Native Playwright Scraper
 * Extracts architectural studios & commercial interior designers without Docker or external APIs.
 * Strictly zero em dashes.
 */

const { chromium } = require('@playwright/test');
const config = require('./config');

/**
 * Scrapes Google Maps for a given query string using Microsoft Edge.
 * @param {string} query Search query (e.g. "commercial interior designers Bodakdev Ahmedabad")
 * @param {number} maxResults Maximum number of listings to collect (default: 30)
 * @returns {Promise<Array<Object>>}
 */
async function scrapeGoogleMaps(query, maxResults = 30) {
  console.log(`\n[SCRAPER] Launching headless browser for query: "${query}"`);
  
  const browser = await chromium.launch({
    channel: config.scraper.browserChannel,
    headless: true
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    viewport: config.scraper.viewport
  });

  const page = await context.newPage();
  const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(query)}?hl=en`;

  try {
    console.log(`[SCRAPER] Navigating to Google Maps...`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: config.scraper.pageTimeoutMs });
    await page.waitForTimeout(3000);

    // Accept consent if prompted
    const consentBtn = await page.$('button[aria-label*="Accept all"], button[aria-label*="Agree"]');
    if (consentBtn) {
      await consentBtn.click();
      await page.waitForTimeout(1500);
    }

    // Locate the scrollable feed
    const feed = await page.$('div[role="feed"]');
    if (!feed) {
      console.warn('[SCRAPER] No feed element found. Search might have returned 0 results or direct place.');
      await browser.close();
      return [];
    }

    // Scroll to load listings until maxResults reached or feed ends
    console.log(`[SCRAPER] Scrolling feed to collect at least ${maxResults} listings...`);
    let previousCount = 0;
    let unchangedRounds = 0;

    for (let scroll = 0; scroll < config.scraper.scrollCount * 2; scroll++) {
      const currentLinks = await page.$$('a[href*="/maps/place/"]');
      if (currentLinks.length >= maxResults) {
        console.log(`[SCRAPER] Reached target count of ${currentLinks.length} listings.`);
        break;
      }

      if (currentLinks.length === previousCount) {
        unchangedRounds++;
        if (unchangedRounds >= 3) {
          console.log(`[SCRAPER] Feed reached the end (${currentLinks.length} listings found).`);
          break;
        }
      } else {
        unchangedRounds = 0;
      }

      previousCount = currentLinks.length;

      // Scroll feed down
      await page.evaluate((el) => {
        el.scrollBy(0, 1800);
      }, feed);
      await page.waitForTimeout(config.scraper.scrollStepDelayMs);
    }

    // Extract all card elements
    const rawCards = await page.evaluate(() => {
      const feedEl = document.querySelector('div[role="feed"]');
      if (!feedEl) return [];

      const items = feedEl.querySelectorAll('div[jsaction*="mouseover"]');
      const results = [];

      items.forEach((item) => {
        const link = item.querySelector('a[href*="/maps/place/"]');
        if (!link) return;

        const title = (link.getAttribute('aria-label') || link.innerText || '').trim();
        const mapsUrl = link.getAttribute('href') || '';

        // Extract website button
        const webLink = item.querySelector('a[data-value="Website"], a[aria-label*="website" i]');
        let website = webLink ? webLink.getAttribute('href') : null;

        // Clean redirect URLs if present
        if (website && website.includes('google.com/url?q=')) {
          try {
            const parsed = new URL(website);
            website = parsed.searchParams.get('q') || website;
          } catch (_) {}
        }

        // Clean tracking parameters from website
        if (website) {
          try {
            const parsed = new URL(website);
            parsed.search = '';
            website = parsed.toString().replace(/\/$/, '');
          } catch (_) {}
        }

        // Rating & Reviews
        const ratingEl = item.querySelector('span[aria-label*="stars"]');
        const ratingText = ratingEl ? ratingEl.getAttribute('aria-label') : '';
        const ratingMatch = ratingText.match(/([0-9.]+)\s*stars/i);
        const rating = ratingMatch ? parseFloat(ratingMatch[1]) : null;

        // Reviews count
        const textContent = item.innerText || '';
        const reviewsMatch = textContent.match(/\(([0-9,]+)\)/);
        const reviewsCount = reviewsMatch ? parseInt(reviewsMatch[1].replace(/,/g, ''), 10) : 0;

        // Extract phone number regex from card text
        const phoneMatch = textContent.match(/(?:(?:\+91|0)?\s*[6-9]\d{4}\s*\d{5})|(?:\d{2,4}[-\s]?\d{6,8})/);
        const phone = phoneMatch ? phoneMatch[0].trim() : null;

        // Extract category & address snippet
        const lines = textContent.split('\n').map(l => l.trim()).filter(Boolean);
        let category = 'Interior designer';
        let addressSnippet = '';

        for (const line of lines) {
          const lower = line.toLowerCase();
          if (line.includes('·') && !lower.includes('open') && !lower.includes('close') && !lower.includes('closing')) {
            const parts = line.split('·').map(p => p.trim());
            if (parts[0]) category = parts[0];
            if (parts[1]) addressSnippet = parts.slice(1).join(', ');
          }
        }

        // Extract Place ID from mapsUrl
        let placeId = null;
        const placeIdMatch = mapsUrl.match(/19s([A-Za-z0-9_-]+)/) || mapsUrl.match(/1s([0-9a-fA-Fx:]+)/);
        if (placeIdMatch) {
          placeId = placeIdMatch[1];
        }

        results.push({
          studioName: title,
          category,
          addressSnippet,
          phone,
          website,
          rating,
          reviewsCount,
          mapsUrl,
          placeId
        });
      });

      return results;
    });

    // Deduplicate by mapsUrl or studioName
    const seen = new Set();
    const cleanList = [];
    for (const card of rawCards) {
      const key = card.mapsUrl || card.studioName.toLowerCase();
      if (!seen.has(key) && card.studioName.length > 1) {
        seen.add(key);
        cleanList.push({
          ...card,
          searchQuery: query,
          scrapedAt: new Date().toISOString()
        });
      }
    }

    console.log(`[SCRAPER] Extracted ${cleanList.length} unique studios from query: "${query}"`);
    await browser.close();
    return cleanList.slice(0, maxResults);

  } catch (err) {
    console.error(`[SCRAPER] Error scraping query "${query}":`, err.message);
    await browser.close();
    return [];
  }
}

module.exports = { scrapeGoogleMaps };
