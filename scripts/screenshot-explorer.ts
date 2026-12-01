import { chromium } from '@playwright/test';

async function main() {
  console.log('Navigating to http://localhost:3000/leads-explorer...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();

  await page.goto('http://localhost:3000/leads-explorer', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const screenshotPath = 'C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/leads-explorer-master-table.png';
  await page.screenshot({ path: screenshotPath, fullPage: false });
  console.log('📸 Master table screenshot saved to:', screenshotPath);

  // Switch to cards view
  const cardsBtn = page.locator('button:has-text("Cards View")');
  if (await cardsBtn.count() > 0) {
    await cardsBtn.first().click();
    await page.waitForTimeout(1000);
    const cardsScreenshot = 'C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/leads-explorer-cards-view.png';
    await page.screenshot({ path: cardsScreenshot, fullPage: false });
    console.log('📸 Cards view screenshot saved to:', cardsScreenshot);
  }

  // Open first AI audit modal
  const inspectBtn = page.locator('button:has-text("Inspect AI")');
  if (await inspectBtn.count() > 0) {
    await inspectBtn.first().click();
    await page.waitForTimeout(1000);
    const modalScreenshot = 'C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/leads-explorer-ai-modal.png';
    await page.screenshot({ path: modalScreenshot, fullPage: false });
    console.log('📸 AI Inspector Modal screenshot saved to:', modalScreenshot);
  }

  await browser.close();
  console.log('✅ Explorer verification complete!');
}

main().catch(err => {
  console.error('Failed to screenshot explorer:', err);
  process.exit(1);
});
