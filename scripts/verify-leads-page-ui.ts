import { chromium } from '@playwright/test';

async function main() {
  console.log('🌐 Launching Playwright browser to log in and verify /leads page...');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });

  const page = await context.newPage();

  console.log('1. Navigating to login page...');
  await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });

  console.log('2. Filling credentials (admin / admin123)...');
  await page.fill('input[type="text"], input[name="username"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button:has-text("Sign In")');

  console.log('3. Waiting for authentication and navigation...');
  await page.waitForNavigation({ waitUntil: 'networkidle', timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1000);

  console.log('4. Navigating to http://localhost:3000/leads...');
  await page.goto('http://localhost:3000/leads', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  const screenshotPath = 'C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/gemini-leads-desk-live.png';
  await page.screenshot({ path: screenshotPath, fullPage: false });
  console.log('📸 Screenshot saved to:', screenshotPath);

  // Click on "Prahlad Nagar" area filter
  const prahladBtn = page.locator('button:has-text("Prahlad Nagar")');
  if (await prahladBtn.count() > 0) {
    await prahladBtn.first().click();
    await page.waitForTimeout(1500);
    const prahladScreenshot = 'C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/gemini-leads-prahlad-nagar.png';
    await page.screenshot({ path: prahladScreenshot, fullPage: false });
    console.log('📸 Prahlad Nagar filtered screenshot saved to:', prahladScreenshot);
  }

  await browser.close();
  console.log('✅ Visual verification complete!');
}

main().catch(err => {
  console.error('Playwright verification failed:', err);
  process.exit(1);
});
