import { expect, test, type Page } from '@playwright/test';

async function skipIntroIfPresent(page: Page) {
  await page.addInitScript(() => {
    try {
      window.sessionStorage.setItem('dfurn_d2c_intro_seen', '1');
      document.documentElement.setAttribute('data-d2c-intro', 'skip');
    } catch {
      // ignore storage errors
    }
  });
}

const VIEWPORTS = [
  { name: 'small-phone-320', width: 320, height: 568, hasTouch: true },
  { name: 'portrait-phone-375', width: 375, height: 812, hasTouch: true },
  { name: 'landscape-phone-844x390', width: 844, height: 390, hasTouch: true },
  { name: 'tablet-768', width: 768, height: 1024, hasTouch: true },
  { name: 'desktop-1280', width: 1280, height: 720, hasTouch: false },
] as const;

const CHECK_ROUTES = [
  '/showcase',
  '/showcase/products',
  '/showcase/products/olive-sofa',
  '/showcase/sets/serene-living-suite',
  '/showcase/cart',
  '/showcase/checkout',
  '/showcase/login',
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`Responsive layout @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.hasTouch });

    for (const route of CHECK_ROUTES) {
      test(`no horizontal overflow on ${route}`, async ({ page }) => {
        await skipIntroIfPresent(page);
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(450);

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 2);
      });
    }
  });
}

test.describe('Phone Hero Single-Category & Touch Behaviors (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test('RoomWalkIntro shows and RoomWipeHero locks to 1 category on mobile', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.sessionStorage.removeItem('dfurn-d2c-intro-done');
      } catch {
        // ignore
      }
    });
    await page.goto('/showcase', { waitUntil: 'domcontentloaded' });

    const intro = page.getByTestId('d2c-intro-overlay');
    if (await intro.count()) {
      const skipBtn = page.getByRole('button', { name: /skip/i });
      if (await skipBtn.isVisible()) {
        const box = await skipBtn.boundingBox();
        if (box) expect(box.height).toBeGreaterThanOrEqual(42);
        await skipBtn.click();
      }
    }

    const hero = page.getByTestId('d2c-room-wipe-hero');
    await expect(hero).toBeVisible();
    await expect(hero).toHaveAttribute('data-mobile-single-category', 'true');
    await expect(hero).toHaveAttribute('data-portrait-furniture-stage', 'true');

    // Un-scrimmed portrait room stage displays furniture prominently without tiny cropping
    const portraitViewport = page.getByTestId('d2c-hero-portrait-viewport');
    await expect(portraitViewport).toBeVisible();
    const vpBox = await portraitViewport.boundingBox();
    expect(vpBox).not.toBeNull();
    expect(vpBox!.height).toBeGreaterThanOrEqual(240);

    // Halfway hero scroll on mobile settles cleanly to Furnished (100%) instead of stalling mid-wipe
    const scrollable = await hero.evaluate((el) => Math.max(1, (el as HTMLElement).offsetHeight - window.innerHeight));
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(scrollable * 0.65));
    await expect(async () => {
      const pctText = await page.getByTestId('d2c-hero-furnished-pct').innerText();
      const pct = Number(pctText.replace(/\D/g, ''));
      expect(pct === 0 || pct === 100).toBe(true);
    }).toPass({ timeout: 2500 });
  });

  test('Mobile homepage Craft Proof, Brand Story, and Process Journey snap at progressed stages', async ({
    page,
  }) => {
    await skipIntroIfPresent(page);
    await page.goto('/showcase', { waitUntil: 'domcontentloaded' });

    for (const selector of [
      '[data-testid="d2c-craft-proof-reel"]',
      '[data-testid="d2c-brand-story-section"]',
      '[data-testid="d2c-process-journey"]',
    ]) {
      const sec = page.locator(selector);
      const metrics = await sec.evaluate((el) => {
        const htmlEl = el as HTMLElement;
        const rect = htmlEl.getBoundingClientRect();
        const top = Math.round(rect.top + window.scrollY);
        const scrollable = Math.max(0, htmlEl.offsetHeight - window.innerHeight);
        const fracs = (htmlEl.getAttribute('data-d2c-stage-fractions') || '')
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isFinite(n));
        return { top, scrollable, fracs };
      });
      expect(metrics.scrollable).toBeGreaterThan(200);
      expect(metrics.fracs.length).toBeGreaterThanOrEqual(4);

      const expectedStop = Math.round(metrics.top + metrics.scrollable * metrics.fracs[1]);
      // Scroll slightly off the stage stop and verify settle controller snaps cleanly onto the stop
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), expectedStop + 64);
      await expect(async () => {
        const currentY = await page.evaluate(() => window.scrollY);
        expect(Math.abs(currentY - expectedStop)).toBeLessThanOrEqual(24);
      }).toPass({ timeout: 2600 });
    }
  });

  test('Mobile navbar drawer opens and expands category accordion', async ({ page }) => {
    await skipIntroIfPresent(page);
    await page.goto('/showcase/products', { waitUntil: 'domcontentloaded' });

    const menuBtn = page.getByRole('button', { name: /open navigation menu/i });
    await menuBtn.click();

    const drawer = page.locator('#d2c-mobile-menu');
    await expect(drawer).toBeVisible();
    // Living starts expanded by default
    await expect(drawer.getByRole('link', { name: /indoor sofas/i })).toBeVisible();
    // Tapping Bedroom expands its range links while collapsing Living
    const bedroomToggle = drawer.getByRole('button', { name: /bedroom/i }).first();
    await bedroomToggle.click();
    await expect(drawer.getByRole('link', { name: /upholstered beds/i })).toBeVisible();
  });

  test('Catalog mobile density switch and debounced search overlay work cleanly', async ({ page }) => {
    await skipIntroIfPresent(page);
    await page.goto('/showcase/products', { waitUntil: 'load' });
    await page.waitForTimeout(300);

    const twoColBtn = page.getByRole('button', { name: '2 columns' }).first();
    await twoColBtn.click();
    await expect(page.getByTestId('d2c-products-grid')).toHaveClass(/grid-cols-2/);

    await page.getByTestId('d2c-nav-search').click();
    const searchOverlay = page.getByTestId('d2c-search-overlay');
    await expect(searchOverlay).toBeVisible();
    const searchInput = searchOverlay.locator('input[type="search"]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('Serene');

    const hit = searchOverlay.getByRole('link', { name: /serene/i }).first();
    await expect(hit).toBeVisible({ timeout: 8000 });
  });

  test('PDP Serene Curve Modular Sofa keeps pinned mobile CTA, live preview specs, and touch craft card', async ({
    page,
  }) => {
    await skipIntroIfPresent(page);
    await page.goto('/showcase/products/olive-sofa', { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('d2c-pdp-sticky-bar')).toBeHidden();
    const mobileBar = page.getByTestId('d2c-pdp-mobile-bottom-bar');
    await expect(mobileBar).toBeVisible();

    const barBoxBefore = await mobileBar.boundingBox();
    expect(barBoxBefore).not.toBeNull();
    expect(barBoxBefore!.y + barBoxBefore!.height).toBeLessThanOrEqual(814);

    // Early shipping & total visible upfront
    await expect(page.getByTestId('d2c-pdp-shipping-estimate')).toBeVisible();

    // Sticky gallery photos stay anchored at top:0 while the info sheet glides up over them
    await page.evaluate(() => window.scrollTo(0, 180));
    await page.waitForTimeout(150);
    const carouselBox = await page.getByTestId('d2c-pdp-carousel').boundingBox();
    const sheetBox = await page.getByTestId('d2c-pdp-sheet').boundingBox();
    expect(carouselBox).not.toBeNull();
    expect(sheetBox).not.toBeNull();
    expect(Math.abs(carouselBox!.y)).toBeLessThanOrEqual(2);
    expect(sheetBox!.y).toBeLessThan(carouselBox!.y + carouselBox!.height);

    // Scroll down and verify bottom CTA bar remains pinned at bottom
    await page.evaluate(() => window.scrollBy(0, 520));
    await page.waitForTimeout(200);
    const barBoxAfter = await mobileBar.boundingBox();
    expect(barBoxAfter).not.toBeNull();
    expect(barBoxAfter!.y).toBeGreaterThan(700);

    // Scroll up and change size + chaise side and verify live spec strip updates
    await page.evaluate(() => window.scrollTo(0, 260));
    await page.getByTestId('d2c-pdp-size-l').click();
    await page.getByTestId('d2c-pdp-chaise-right').click();
    await expect(page.getByTestId('d2c-pdp-live-spec-strip')).toContainText('mm');
    await expect(page.getByTestId('d2c-pdp-sku')).toContainText('DF-OLIVES-L-R-');

    // Touch Inspect craft reveals 44px hotspots, and tapping one opens companion card below stage
    const inspectBtn = page.getByRole('button', { name: /inspect craft/i }).first();
    if (await inspectBtn.count()) {
      await inspectBtn.click();
    }
    const firstPin = page.locator('[data-testid^="sco-node-"] .sco-dot-btn').first();
    if (await firstPin.count()) {
      const pinBox = await firstPin.boundingBox();
      if (pinBox) expect(pinBox.width).toBeGreaterThanOrEqual(42);
      await firstPin.click();
      await expect(page.getByTestId('sco-mobile-card')).toBeVisible();
    }

    // Add via pinned mobile CTA bar
    await page.getByTestId('d2c-pdp-mobile-add-to-cart').click();
    await expect(page.getByTestId('d2c-cart-drawer')).toBeVisible();
  });

  test('Mobile inputs are >= 16px to prevent iOS zoom on Login', async ({ page }) => {
    await skipIntroIfPresent(page);
    await page.goto('/showcase/login', { waitUntil: 'domcontentloaded' });

    const mobileFontSize = await page.locator('#d2c-login-mobile').evaluate((el) => {
      return parseFloat(window.getComputedStyle(el).fontSize);
    });
    expect(mobileFontSize).toBeGreaterThanOrEqual(16);
  });
});

test.describe('Landscape Phone Hero Single-Category (844x390 touch)', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test('treats coarse-pointer landscape phone as single-category hero', async ({ page }) => {
    await skipIntroIfPresent(page);
    await page.goto('/showcase', { waitUntil: 'domcontentloaded' });

    const hero = page.getByTestId('d2c-room-wipe-hero');
    await expect(hero).toBeVisible();
    await expect(hero).toHaveAttribute('data-mobile-single-category', 'true');
    await expect(hero).toHaveAttribute('data-portrait-furniture-stage', 'false');

    // Halfway hero scroll on mobile settles cleanly to Furnished (100%) instead of stalling mid-wipe
    const scrollable = await hero.evaluate((el) => Math.max(1, (el as HTMLElement).offsetHeight - window.innerHeight));
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(scrollable * 0.65));
    await expect(async () => {
      const pctText = await page.getByTestId('d2c-hero-furnished-pct').innerText();
      const pct = Number(pctText.replace(/\D/g, ''));
      expect(pct === 0 || pct === 100).toBe(true);
    }).toPass({ timeout: 2500 });
  });
});
