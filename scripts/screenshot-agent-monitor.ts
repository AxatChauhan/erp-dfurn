import { chromium } from '@playwright/test';
import path from 'path';

async function main() {
  const artifactDir = 'C:/Users/DELL/.gemini/antigravity/brain/0e3fe5a9-ad48-4b83-96ef-f0cc00fec55d';
  const browser = await chromium.launch({ headless: true });

  // 1. Mobile Screenshot (iPhone 14 / modern smartphone: 390 x 844)
  console.log('Capturing mobile view with presence bar (390x844)...');
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto('http://127.0.0.1:3000/agent-monitor', { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(3000);

  const mobileScreenshot = path.join(artifactDir, 'agent-monitor-mobile-presence.png');
  await mobilePage.screenshot({ path: mobileScreenshot, fullPage: false });
  console.log('📸 Mobile presence screenshot saved to:', mobileScreenshot);

  // 2. Click "Change Status" to show interactive editing mode
  const editBtn = mobilePage.locator('button:has-text("Change Status")');
  if ((await editBtn.count()) > 0) {
    await editBtn.first().click();
    await mobilePage.waitForTimeout(800);
    const editingScreenshot = path.join(artifactDir, 'agent-monitor-mobile-editing-status.png');
    await mobilePage.screenshot({ path: editingScreenshot, fullPage: false });
    console.log('📸 Mobile editing status screenshot saved to:', editingScreenshot);
  }

  await mobileContext.close();
  await browser.close();
  console.log('✅ Capture complete!');
}

main().catch((err) => {
  console.error('Failed to capture:', err);
  process.exit(1);
});
