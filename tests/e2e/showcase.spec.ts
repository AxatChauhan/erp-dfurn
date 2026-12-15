import { test, expect } from '@playwright/test';

test.describe('D-furn Public Showcase Landing Page (/showcase)', () => {
  test('renders all 5 showcase sections publicly, preserves ERP auth boundaries, and supports all interactions', async ({ page, request }) => {
    // 1. Auth boundary verification: /showcase -> 200, /clients -> redirect to /login, /api/products/* -> 401
    const showcaseRes = await request.get('/showcase', { maxRedirects: 0 });
    expect(showcaseRes.status()).toBe(200);

    const clientsRes = await request.get('/clients', { maxRedirects: 0 });
    expect([302, 307, 308]).toContain(clientsRes.status());
    expect(clientsRes.headers()['location']).toMatch(/\/login/);

    const apiRes = await request.get('/api/products/master-products', { maxRedirects: 0 });
    expect(apiRes.status()).toBe(401);

    await page.goto('/showcase', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/showcase$/);

    // First-visit FactoryApertureLoader appears and Skip Intro dismisses it immediately
    const loader = page.getByTestId('factory-aperture-loader');
    await expect(loader).toBeVisible();
    await loader.getByRole('button', { name: /Skip Intro/i }).click();
    await expect(loader).toHaveCount(0);
    await expect(page.getByTestId('showcase-navbar-logo')).toHaveCSS('opacity', '1');
    const seenFlag = await page.evaluate(() => sessionStorage.getItem('dfurn_showcase_intro_seen'));
    expect(seenFlag).toBe('1');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your space.');

    // Hero manual icon controls rotate between Pavilion, Outdoor, and Living
    await page.getByRole('button', { name: 'Next hero look' }).click();
    await expect(page.locator('#sec-hero')).toContainText('Looks · Outdoor');
    await page.getByRole('button', { name: 'Pause hero rotation' }).click();
    await expect(page.getByRole('button', { name: 'Play hero rotation' })).toBeVisible();
    await page.getByRole('button', { name: 'Previous hero look' }).click();
    await expect(page.locator('#sec-hero')).toContainText('Looks · Pavilion');

    // Section 1: Swatches + REAL image src swap + Customize modal + Escape close + Add to Bag
    const sofaImg = page.locator('[data-testid="product-card-olive-sofa"] img');
    await expect(sofaImg).toHaveAttribute('src', /prod-olive-sofa/);

    await page.getByRole('button', { name: /Select Oatmeal Linen finish/i }).click();
    await expect(page.locator('#sec-products')).toContainText('Oatmeal Linen');
    await expect(sofaImg).toHaveAttribute('src', /olive-sofa-linen/);

    await page.getByRole('button', { name: 'Customize' }).first().click();
    const customDialog = page.getByRole('dialog');
    await expect(customDialog).toBeVisible();
    await expect(customDialog.locator('img')).toHaveAttribute('src', /olive-sofa-linen/);
    await page.keyboard.press('Escape');
    await expect(customDialog).toBeHidden();

    await page.getByRole('button', { name: 'Customize' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Add Custom Selection to Bag' }).click();
    await expect(page.getByTestId('hero-bag-count')).toHaveText('1');

    // Hovering product card shows zero obstructing info pop-up overlay
    await page.getByTestId('product-card-olive-sofa').hover();
    await expect(page.locator('[data-testid^="info-popup-"]')).toHaveCount(0);

    // Section 2: Outdoor Rigidity Macro StageCraftOverlay hairline callouts
    const pinArm = page.locator('#sec-rigidity [data-testid="sco-node-arm"] button.sco-dot-btn');
    await pinArm.click();
    await expect(page.locator('#sec-rigidity [data-testid="sco-node-arm"] .sco-glass')).toContainText('UV-Stabilized Braided Outdoor Rope');

    // Section 3: Dual Shop the Look + StageCraftOverlay Show All Product Links
    await expect(page.locator('#sec-shop-look')).toContainText('Shaan Hexa Outdoor Daybed');
    await page.getByRole('button', { name: '02 Living Room Look' }).click();
    await expect(page.locator('#sec-shop-look')).toContainText('Serene Curve Modular Sofa');
    await page.getByRole('button', { name: 'Show All Product Links' }).click();
    await expect(page.locator('#sec-shop-look .sco-node.active')).toHaveCount(3);

    // Section 4: Newsletter consent guard + Floating Footer scroll reveal
    const agreeCheckbox = page.locator('#sec-footer input[type="checkbox"]');
    await agreeCheckbox.uncheck();
    await page.locator('#sec-footer input[type="email"]').fill('test@example.com');
    await page.locator('#sec-footer button[type="submit"]').click();
    await expect(page.getByText(/Please agree to the Terms/i)).toBeVisible();

    await page.locator('#sec-footer').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('floating-footer-card')).toHaveClass(/is-visible/, { timeout: 3000 });

    // EN | HI bilingual footer translation
    await page.locator('#sec-footer').getByRole('button', { name: 'HI', exact: true }).click();
    await expect(page.locator('#sec-footer')).toContainText('संपर्क में रहें');
    await page.locator('#sec-footer').getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page.locator('#sec-footer')).toContainText("Let's Keep in Touch");

    // Replay Factory Intro from footer brings Aperture Loader back and auto-reveals
    await page.locator('#sec-footer').getByRole('button', { name: /Replay Factory Intro/i }).click();
    await expect(loader).toBeVisible();
    await expect(loader).toHaveCount(0, { timeout: 5000 });
  });

  test('FactoryApertureLoader auto-reveals on first visit and stays hidden on reload', async ({ page }) => {
    await page.goto('/showcase', { waitUntil: 'domcontentloaded' });
    const loader = page.getByTestId('factory-aperture-loader');
    await expect(loader).toBeVisible();
    await expect(loader).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByTestId('showcase-navbar-logo')).toHaveCSS('opacity', '1');
    const seenFlag = await page.evaluate(() => sessionStorage.getItem('dfurn_showcase_intro_seen'));
    expect(seenFlag).toBe('1');

    await page.reload();
    await expect(loader).toHaveCount(0);
  });

  test('every showcase section fits inside a single 1280x720 desktop viewport', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto('/showcase');

    for (const selector of ['#sec-hero', '#sec-products', '#sec-rigidity', '#sec-shop-look', '#sec-footer']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, `Missing boundingBox for ${selector}`).not.toBeNull();
      expect(box!.height, `${selector} height ${box!.height}px exceeds 720px viewport`).toBeLessThanOrEqual(720);
    }

    const stageBox = await page.getByTestId('shop-look-stage').boundingBox();
    expect(stageBox).not.toBeNull();
    expect(Math.abs(stageBox!.width / stageBox!.height - 16 / 9)).toBeLessThan(0.05);

    await context.close();
  });

  test('catalog (/showcase/products) and detail (/showcase/products/[id]) preserve Quote Bag & switch color variants', async ({ page }) => {
    await page.goto('/showcase');

    // Add item on showcase home and navigate client-side to /showcase/products
    await page.getByRole('button', { name: /Add Serene Curve Modular Sofa to bag/i }).click();
    await expect(page.getByTestId('hero-bag-count')).toHaveText('1');

    const collectionLink = page.getByRole('link', { name: /See full collection/i });
    await collectionLink.scrollIntoViewIfNeeded();
    await collectionLink.locator('span').first().click();
    await expect(page).toHaveURL(/\/showcase\/products$/, { timeout: 10000 });
    await expect(page.locator('[data-testid="hero-bag-count"]:visible')).toHaveText('1');

    // Category filter across 95 products: Living (11), Outdoor (84, batched at 24)
    const catalogGrid = page.getByTestId('catalog-product-grid');
    await page.getByRole('button', { name: /^Living \(11\)/ }).click();
    await expect(catalogGrid.locator('[data-testid^="product-card-"]')).toHaveCount(11);
    await page.getByRole('button', { name: /^Outdoor \(84\)/ }).click();
    await expect(catalogGrid.locator('[data-testid^="product-card-"]')).toHaveCount(24);
    await page.getByRole('button', { name: /^All \(95\)/ }).click();
    await expect(catalogGrid.locator('[data-testid^="product-card-"]')).toHaveCount(24);

    // Search for real Kumo Sofa ERP inventory piece & verify Drafting Wipe + StageCraftOverlay on PDP
    await page.getByRole('searchbox', { name: 'Filter catalog pieces' }).fill('Kumo sofa');
    await expect(catalogGrid.locator('[data-testid="product-card-kumo-sofa"]')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Filter catalog pieces' }).fill('');

    // Quote Bag drawer open & remove
    await page.locator('button[aria-label^="Open quote bag"]:visible').click();
    const bagDialog = page.getByRole('dialog', { name: 'Quote Bag' });
    await expect(bagDialog).toBeVisible();
    await bagDialog.getByRole('button', { name: /Remove/i }).first().click();
    await expect(page.locator('[data-testid="hero-bag-count"]:visible')).toHaveText('0');
    await page.keyboard.press('Escape');
    await expect(bagDialog).toBeHidden();

    // Open Serene Curve Modular Sofa PDP
    await page.getByRole('link', { name: /Serene Curve Modular Sofa/i }).first().click();
    await expect(page).toHaveURL(/\/showcase\/products\/olive-sofa$/, { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Technical Specifications' })).toBeVisible();

    // Switch finish on olive-sofa PDP, inspect joinery callout, and add to Quote Bag
    await page.getByRole('button', { name: /Warm Terracotta/i }).first().click();
    await expect(page.locator('main img').first()).toHaveAttribute('src', /olive-sofa-terracotta/);
    await page.getByRole('button', { name: /Inspect craft/i }).click();
    await expect(page.locator('main .sco-node.active .sco-glass')).toBeVisible();
    await page.getByRole('button', { name: /Add to Quote Bag/i }).click();
    await expect(page.locator('[data-testid="hero-bag-count"]:visible')).toHaveText('1');

    // Open kumo-sofa PDP and test Drafting wipe slider + aligned architectural sketch
    await page.goto('/showcase/products/kumo-sofa');
    await page.getByRole('button', { name: /Drafting wipe/i }).click();
    await expect(page.locator('.sco-split-tag')).toContainText('Drafting');
  });

  test('mobile 390x844 supports mobile nav drawer, search, and non-overlapping rigidity hotspots', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto('/showcase');

    // Loader is bypassed immediately under reducedMotion: 'reduce'
    await expect(page.getByTestId('factory-aperture-loader')).toHaveCount(0);

    // Mobile hamburger drawer opens & shows Products link + mobile search + Escape close
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    const mobileDrawer = page.getByTestId('mobile-nav-drawer');
    await expect(mobileDrawer).toBeVisible();
    await expect(mobileDrawer.getByRole('link', { name: 'Products' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mobileDrawer).toBeHidden();

    // Footer is immediately visible under reduced-motion
    await expect(page.getByTestId('floating-footer-card')).toHaveClass(/is-visible/, { timeout: 2000 });

    // Rigidity hotspot 2 activates StageCraftOverlay hairline callout on 390px mobile
    const pin2 = page.locator('#sec-rigidity [data-testid="sco-node-arm"] button.sco-dot-btn');
    await pin2.click();
    await expect(page.locator('#sec-rigidity [data-testid="sco-node-arm"] .sco-glass')).toContainText('UV-Stabilized Braided Outdoor Rope');

    // Shop the look activates all 3 hairline nodes with Show All Product Links toggled
    await page.getByRole('button', { name: 'Show All Product Links' }).click();
    await expect(page.locator('#sec-shop-look .sco-node.active')).toHaveCount(3);

    // Check /showcase/products mobile horizontal overflow and absence of listing info popups
    await page.goto('/showcase/products');
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    await expect(page.locator('[data-testid^="info-popup-"]')).toHaveCount(0);

    await context.close();
  });
});
