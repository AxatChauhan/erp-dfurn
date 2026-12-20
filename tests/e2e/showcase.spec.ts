import { expect, test } from '@playwright/test';

const BASE = 'http://localhost:3000';

test.describe('D\'furn D2C Showcase (/showcase)', () => {
  test('intro displays, skips cleanly, and replays from footer', async ({ page }) => {
    await page.goto(`${BASE}/showcase`);
    const intro = page.getByTestId('d2c-intro-overlay');
    await expect(intro).toBeVisible();

    await page.getByTestId('d2c-skip-intro').click();
    await expect(intro).toBeHidden();

    // Replay from footer
    await page.getByTestId('d2c-replay-intro').scrollIntoViewIfNeeded();
    await page.getByTestId('d2c-replay-intro').click();
    await expect(intro).toBeVisible();
    await page.getByTestId('d2c-skip-intro').click();
  });

  test('navbar hides on scroll down, returns on scroll up, and opens mega-menu', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase`);

    const nav = page.getByTestId('d2c-navbar');
    await expect(nav).toHaveAttribute('data-hidden', 'false');

    // Hover Products opens mega-menu
    await nav.getByRole('button', { name: 'Products', exact: true }).hover();
    await expect(page.getByTestId('d2c-mega-menu')).toBeVisible();
    await expect(nav).toHaveAttribute('data-hidden', 'false');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('d2c-mega-menu')).toBeHidden();

    // Blur keyboard focus back to page before mouse-scrolling down
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());

    // Scroll down hides navbar, scroll up reveals
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(180);
    await expect(nav).toHaveAttribute('data-hidden', 'true');

    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(180);
    await expect(nav).toHaveAttribute('data-hidden', 'false');
  });

  test('home sections, accordion pause toggle, and inert loop clone render cleanly', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase`);

    await expect(page.getByTestId('d2c-room-wipe-hero')).toBeVisible();
    await expect(page.getByTestId('d2c-category-accordion')).toBeVisible();
    await expect(page.getByTestId('d2c-rigidity-section')).toBeVisible();
    await expect(page.getByTestId('d2c-bestsellers')).toBeVisible();
    // Strictly 3 bestsellers rendered
    await expect(page.getByTestId('d2c-bestsellers').locator('article')).toHaveCount(3);

    // Live color change on signature bestseller card (olive-sofa -> Warm Terracotta)
    const oliveCard = page.getByTestId('product-card-olive-sofa');
    const firstImg = await oliveCard.locator('img').first().getAttribute('src');
    await oliveCard.getByRole('button', { name: 'Select Warm Terracotta' }).click();
    const swappedImg = await oliveCard.locator('img').first().getAttribute('src');
    expect(swappedImg).not.toBe(firstImg);

    await expect(page.getByTestId('d2c-customization-section')).toBeVisible();
    await expect(page.getByTestId('d2c-process-journey')).toBeVisible();

    const pauseBtn = page.getByTestId('d2c-accordion-pause');
    await pauseBtn.click();
    await expect(pauseBtn).toHaveAttribute('aria-label', 'Play category rotation');

    const clone = page.locator('[data-d2c-loop-clone="true"]');
    await expect(clone).toHaveAttribute('aria-hidden', 'true');
    await expect(clone).toHaveAttribute('inert', '');
  });

  test('products page density toggle, filter drawer, and category redirects work', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products`);

    const grid = page.getByTestId('d2c-products-grid');
    await expect(grid).toHaveAttribute('data-density', '3');
    await page.getByRole('button', { name: '4 columns' }).click();
    await expect(grid).toHaveAttribute('data-density', '4');

    await page.getByTestId('d2c-filter-toggle').click();
    const filterDialog = page.getByRole('dialog', { name: 'Filter products' });
    await expect(filterDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(filterDialog).toBeHidden();

    // Legacy redirect
    await page.goto(`${BASE}/showcase/categories/outdoor-chairs`);
    await expect(page).toHaveURL(/\/showcase\/categories\/outdoor\?range=outdoor-chairs/);
  });

  test('PDP PRODUCT/FABRIC toggle, sample request, and cart persistence work', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products/kumo-sofa`);

    await page.getByTestId('d2c-pdp-toggle-fabric').click();
    await expect(page.getByTestId('d2c-pdp-toggle-fabric')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('d2c-request-sample').click();
    await page.getByTestId('d2c-pdp-add-to-cart').click();
    await expect(page.getByTestId('d2c-cart-drawer')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('d2c-nav-cart')).toContainText('1');
  });

  test('login mock sign-in persists session in Account sheet and reduced motion keeps content visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${BASE}/showcase`);
    await expect(page.getByTestId('d2c-intro-overlay')).toBeHidden();
    await expect(page.getByTestId('d2c-room-wipe-hero')).toBeVisible();

    await page.goto(`${BASE}/showcase/login`);
    await page.locator('#d2c-login-email').fill('studio@dfurn.in');
    await page.locator('#d2c-login-password').fill('preview123');
    await page.getByTestId('d2c-login-submit').click();

    await expect(page).toHaveURL(/\/showcase$/);
    await page.getByTestId('d2c-nav-account').filter({ visible: true }).click();
    await expect(page.getByTestId('d2c-account-sheet')).toContainText('studio@dfurn.in');
  });
});
