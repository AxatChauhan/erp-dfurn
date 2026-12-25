import { expect, test } from '@playwright/test';

const BASE = 'http://localhost:3000';

test.describe('D\'furn D2C Pending Tasks & Mobile Polish', () => {
  test.setTimeout(60000);

  test('AEO endpoints, SEO routes, and HTTP security headers are active', async ({ request }) => {
    const llms = await request.get(`${BASE}/llms.txt`);
    expect(llms.status()).toBe(200);
    const llmsText = await llms.text();
    expect(llmsText).toContain("D'furn");
    expect(llmsText).toContain('/showcase/policies');
    expect(llmsText).not.toContain('—');

    const llmsFull = await request.get(`${BASE}/llms-full.txt`);
    expect(llmsFull.status()).toBe(200);
    const fullText = await llmsFull.text();
    expect(fullText).toContain('18% GST');
    expect(fullText).not.toContain('—');

    const robots = await request.get(`${BASE}/robots.txt`);
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain('/llms.txt');
    expect(robotsText).toContain('OAI-SearchBot');

    const sitemap = await request.get(`${BASE}/sitemap.xml`);
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('/showcase/policies');

    const showcaseRes = await request.get(`${BASE}/showcase`);
    expect(showcaseRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(showcaseRes.headers()['x-frame-options']).toBe('SAMEORIGIN');
    expect(showcaseRes.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(showcaseRes.headers()['content-security-policy-report-only']).toContain('checkout.razorpay.com');
  });

  test('Order tracking API blocks unauthorized enumeration (401)', async ({ request }) => {
    const res = await request.get(`${BASE}/api/showcase/order/DFW-100001`);
    expect(res.status()).toBe(401);

    const payRes = await request.post(`${BASE}/api/showcase/checkout/create-payment`, {
      data: { orderId: 'DFW-100001' },
    });
    expect([401, 404]).toContain(payRes.status());
  });

  test('About Us and Policies pages render clean plain-English copy without brass stamp claims', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));

    await page.goto(`${BASE}/showcase/about`);
    const aboutBody = await page.locator('main').innerText();
    expect(aboutBody.toLowerCase()).not.toContain('brass');
    expect(aboutBody.toLowerCase()).not.toContain('stamped');
    expect(aboutBody).toContain('Clear cover for every part');

    await page.goto(`${BASE}/showcase/policies`);
    const policiesBody = await page.locator('main').innerText();
    expect(policiesBody).toContain('Seller & Grievance Contact');
    expect(policiesBody).toContain('Privacy & Data Rights');
    expect(policiesBody).toContain('Cancellation & Refunds');
  });

  test('Mobile 375px and 320px viewports have zero horizontal overflow across public pages', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));

    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      for (const route of ['/showcase', '/showcase/about', '/showcase/policies', '/showcase/products', '/showcase/sets', '/showcase/login']) {
        await page.goto(`${BASE}${route}`);
        await page.waitForLoadState('domcontentloaded');
        const overflow = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        expect(overflow.scrollW, `Overflow at ${route} (${width}px)`).toBeLessThanOrEqual(overflow.innerW + 1);
      }
    }
  });
});
