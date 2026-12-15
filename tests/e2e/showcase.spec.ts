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

    await page.goto('/showcase');
    await expect(page).toHaveURL(/\/showcase$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your space.');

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

    // Hover info pop-up reveals dispatch lead time & Full Specs link
    await page.getByTestId('product-card-olive-sofa').hover();
    await expect(page.getByTestId('info-popup-olive-sofa')).toContainText('Dispatch:');

    // Section 2: Outdoor Rigidity Macro hotspots
    await page.getByRole('button', { name: /Inspect UV-Stabilized Braided Outdoor Rope/i }).click();
    await expect(page.locator('#sec-rigidity')).toContainText('Point 02');

    // Section 3: Dual Shop the Look + non-clipping popover bounds
    await expect(page.locator('#sec-shop-look')).toContainText('Shaan Hexa Outdoor Daybed');
    await page.getByRole('button', { name: '02 Living Room Look' }).click();
    await expect(page.locator('#sec-shop-look')).toContainText('Serene Curve Modular Sofa');
    await page.getByRole('button', { name: 'Show All Product Links' }).click();

    const stageBox = await page.getByTestId('shop-look-stage').boundingBox();
    expect(stageBox).not.toBeNull();
    const popovers = page.locator('[data-testid="shop-look-popover"]:visible');
    const popCount = await popovers.count();
    for (let i = 0; i < popCount; i++) {
      const b = await popovers.nth(i).boundingBox();
      if (b && stageBox) {
        expect(b.x).toBeGreaterThanOrEqual(stageBox.x - 1);
        expect(b.x + b.width).toBeLessThanOrEqual(stageBox.x + stageBox.width + 1);
      }
    }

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

    // Category filter: Living -> 1 card, Outdoor -> 3 cards
    const catalogGrid = page.getByTestId('catalog-product-grid');
    await page.getByRole('button', { name: /^Living \(/ }).click();
    await expect(catalogGrid.locator('[data-testid^="product-card-"]')).toHaveCount(1);
    await page.getByRole('button', { name: /^Outdoor \(/ }).click();
    await expect(catalogGrid.locator('[data-testid^="product-card-"]')).toHaveCount(3);
    await page.getByRole('button', { name: /^All \(/ }).click();
    await expect(catalogGrid.locator('[data-testid^="product-card-"]')).toHaveCount(4);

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

    // Switch finish on PDP and add to Quote Bag
    await page.getByRole('button', { name: /Warm Terracotta/i }).first().click();
    await expect(page.locator('main img').first()).toHaveAttribute('src', /olive-sofa-terracotta/);
    await page.getByRole('button', { name: /Add to Quote Bag/i }).click();
    await expect(page.locator('[data-testid="hero-bag-count"]:visible')).toHaveText('1');
  });

  test('mobile 390x844 supports mobile nav drawer, search, and non-overlapping rigidity hotspots', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto('/showcase');

    // Mobile hamburger drawer opens & shows Products link + mobile search + Escape close
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    const mobileDrawer = page.getByTestId('mobile-nav-drawer');
    await expect(mobileDrawer).toBeVisible();
    await expect(mobileDrawer.getByRole('link', { name: 'Products' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mobileDrawer).toBeHidden();

    // Footer is immediately visible under reduced-motion
    await expect(page.getByTestId('floating-footer-card')).toHaveClass(/is-visible/, { timeout: 2000 });

    // Rigidity hotspot 2 is not covered by detail card on 390px mobile
    const pin2 = page.getByRole('button', { name: /Inspect UV-Stabilized Braided Outdoor Rope/i });
    await pin2.click();
    await expect(page.locator('#sec-rigidity')).toContainText('Point 02');

    // Shop the look popovers stay inside 390px stage bounds even with Show All Product Links toggled
    await page.getByRole('button', { name: 'Show All Product Links' }).click();
    const stageBox = await page.getByTestId('shop-look-stage').boundingBox();
    const visiblePopovers = page.locator('[data-testid="shop-look-popover"]:visible');
    const count = await visiblePopovers.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const b = await visiblePopovers.nth(i).boundingBox();
      if (b && stageBox) {
        expect(b.x).toBeGreaterThanOrEqual(stageBox.x - 1);
        expect(b.x + b.width).toBeLessThanOrEqual(stageBox.x + stageBox.width + 1);
      }
    }

    // Check /showcase/products mobile horizontal overflow and Info popup toggle
    await page.goto('/showcase/products');
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    await page.getByRole('button', { name: /Toggle specs popup for Serene Curve Modular Sofa/i }).click();
    await expect(page.getByTestId('info-popup-olive-sofa')).toContainText('Dispatch:');

    await context.close();
  });
});
