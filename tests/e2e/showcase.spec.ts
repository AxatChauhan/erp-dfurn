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

    // Scrolling down in Hero keeps transparent surface (never turns white before sliding up)
    await page.mouse.wheel(0, 65);
    await page.waitForTimeout(100);
    const midBg = await nav.locator('> div').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(midBg).toBe('rgba(0, 0, 0, 0)');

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
    await expect(page.getByTestId('d2c-hero-room-state')).toBeVisible();
    await expect(page.getByTestId('d2c-hero-furnished-pct')).toBeVisible();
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

    const custSec = page.getByTestId('d2c-customization-section');
    await expect(custSec).toBeVisible();
    await expect(custSec.locator('img')).toHaveCount(0);
    await expect(page.getByTestId('d2c-kinetic-bands')).toBeVisible();

    const journey = page.getByTestId('d2c-process-journey');
    await expect(journey).toBeVisible();
    await expect(page.getByTestId('d2c-doodle-stage')).toBeVisible();
    await expect(journey.locator('img')).toHaveCount(0);
    await expect(page.getByTestId('d2c-doodle-stage').locator('svg').first()).toBeVisible();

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

  test('PDP continuous looping gallery (no pause), Inspect Craft frosted popups, weaves/ropes customization, and related strip work', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products/kumo-sofa`);

    // Top gallery continuously slides even when mouse hovers over it (no pause button)
    const carousel = page.getByTestId('d2c-pdp-carousel');
    await expect(carousel).toBeVisible();
    await expect(page.getByTestId('d2c-pdp-carousel-pause')).toHaveCount(0);
    await page.mouse.move(640, 260);
    const track = carousel.locator('.df-carousel-marquee');
    const scroll0 = await track.evaluate((el) => el.scrollLeft);
    await page.waitForTimeout(900);
    const scroll1 = await track.evaluate((el) => el.scrollLeft);
    expect(scroll1).toBeGreaterThan(scroll0 + 10);

    // Inspect Craft popups have translucent frosted background and stay inside stage bounds
    const inspectBtn = page.locator('button.sco-pill').filter({ hasText: 'Inspect craft' });
    await inspectBtn.scrollIntoViewIfNeeded();
    await inspectBtn.click();
    const craftCheck = await page.evaluate(() => {
      const stage = document.querySelector('[data-testid="d2c-pdp-craft-stage"]');
      const glass = document.querySelector('.sco-node.active .sco-glass');
      if (!stage || !glass) return null;
      const sr = stage.getBoundingClientRect();
      const gr = glass.getBoundingClientRect();
      const cs = getComputedStyle(glass);
      return {
        bg: cs.backgroundColor,
        blur: cs.backdropFilter,
        withinStage: gr.left >= sr.left - 2 && gr.right <= sr.right + 2 && gr.top >= sr.top - 2 && gr.bottom <= sr.bottom + 2,
      };
    });
    expect(craftCheck).toBeTruthy();
    expect(craftCheck!.bg).not.toBe('rgba(0, 0, 0, 0)');
    expect(craftCheck!.blur).toContain('blur');
    expect(craftCheck!.withinStage).toBe(true);

    // Weaves, ropes, and frame customization
    await page.getByTestId('d2c-pdp-tab-weave').click();
    await page.getByRole('button', { name: /Flat Wicker \(12mm\)/i }).click();
    await page.getByRole('button', { name: 'Select rope color Terracotta Clay' }).click();
    await page.getByTestId('d2c-pdp-tab-frame').click();
    await page.getByRole('button', { name: 'Smoked Walnut', exact: true }).click();
    await expect(page.getByTestId('d2c-pdp-config-summary')).toContainText('Flat Wicker (12mm) (Terracotta Clay)');

    await page.getByTestId('d2c-pdp-toggle-fabric').click();
    await expect(page.getByTestId('d2c-pdp-toggle-fabric')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('d2c-draped-fabric-stage')).toBeVisible();
    await expect(page.getByTestId('d2c-pdp-dimensions')).toBeVisible();

    await page.getByTestId('d2c-request-sample').click();
    await page.getByTestId('d2c-pdp-add-to-cart').click();
    await expect(page.getByTestId('d2c-cart-drawer')).toBeVisible();
    await expect(page.getByTestId('d2c-cart-drawer')).toContainText('Flat Wicker (12mm) (Terracotta Clay)');

    // Delete item triggers wobbling confirmation box before deletion
    await page.getByTestId('d2c-cart-remove-0').click();
    await expect(page.getByTestId('d2c-cart-delete-confirm')).toBeVisible();
    await page.getByTestId('d2c-cart-cancel-remove').click();
    await expect(page.getByTestId('d2c-cart-delete-confirm')).toBeHidden();

    // Close cart drawer and verify Bottom Related Products strip
    await page.keyboard.press('Escape');
    const related = page.getByTestId('d2c-pdp-related');
    await related.scrollIntoViewIfNeeded();
    await expect(related.locator('article')).toHaveCount(4);
    await page.getByTestId('d2c-pdp-related-tab-recent').click();
    await expect(page.getByTestId('d2c-pdp-related-tab-recent')).toHaveAttribute('aria-selected', 'true');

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

  test('post-hero sections fit 1280x720 with zero overlap, snap smoothly, and leave footer unsnapped', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase`);

    // (a) Zero horizontal overlap between col-span-7 and col-span-5 in rigidity section
    const cols = await page.getByTestId('d2c-rigidity-section').evaluate((sec) => {
      const left = sec.querySelector('.lg\\:col-span-7')?.getBoundingClientRect();
      const right = sec.querySelector('.lg\\:col-span-5')?.getBoundingClientRect();
      return { left, right };
    });
    expect(cols.left).toBeTruthy();
    expect(cols.right).toBeTruthy();
    expect(cols.left!.right).toBeLessThanOrEqual(cols.right!.left + 1);

    // (b) Post-hero full-screen Home sections fit <= 720px at 1280x720
    for (const tid of [
      'd2c-category-accordion',
      'd2c-rigidity-section',
      'd2c-bestsellers',
      'd2c-customization-section',
    ]) {
      const box = await page.getByTestId(tid).boundingBox();
      expect(box).toBeTruthy();
      expect(box!.height).toBeLessThanOrEqual(720);
    }

    // (c) Wheel scroll inside post-hero snaps to next section; continuous scrub inside journey moves freely without discrete snap jumps
    const catTop = await page.getByTestId('d2c-category-accordion').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    const rigTop = await page.getByTestId('d2c-rigidity-section').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), catTop);
    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(800);
    const snappedY = await page.evaluate(() => Math.round(window.scrollY));
    expect(Math.abs(snappedY - rigTop)).toBeLessThanOrEqual(8);

    const journeyTop = await page.getByTestId('d2c-process-journey').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y + 180, behavior: 'instant' }), journeyTop);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(260);
    const jCounter = Number(await page.getByTestId('d2c-journey-counter').textContent());
    expect(jCounter).toBeGreaterThan(5);
    expect(jCounter).toBeLessThan(35);

    const footerTop = await page.getByTestId('d2c-footer').first().evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y + 40, behavior: 'instant' }), footerTop);
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(450);
    const afterFooterScrollY = await page.evaluate(() => Math.round(window.scrollY));
    expect(afterFooterScrollY).toBeGreaterThanOrEqual(footerTop + 40);
  });

  test('Hybrid PDP Customizer updates SKU, live price, 17 fabric catalogue drawer, L-shape mirror, and Ahmedabad Own-Fabric pickup', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products/olive-sofa`);

    const initialSku = await page.getByTestId('d2c-pdp-sku').textContent();
    expect(initialSku).toContain('DF-OLIVES-3S-');

    // Switch to L-Shape Sectional + Right Facing orientation
    await page.getByTestId('d2c-pdp-size-l').click();
    await page.getByTestId('d2c-pdp-chaise-right').click();
    await expect(page.getByTestId('d2c-pdp-sku')).toContainText('DF-OLIVES-L-R-');
    await expect(page.getByTestId('d2c-pdp-live-price')).toContainText('89,500');

    // Open BoConcept-style 17 Fabric Books drawer, pick NOVEL - Saddle Clay, apply
    await page.getByTestId('d2c-open-fabric-drawer').click();
    const drawer = page.getByTestId('d2c-fabric-drawer');
    await expect(drawer).toBeVisible();
    await page.getByTestId('d2c-drawer-tab-catalogues').click();
    await drawer.getByRole('button', { name: 'Saddle Clay' }).click();
    await drawer.getByRole('button', { name: 'Apply Finish' }).click();
    await expect(drawer).toBeHidden();

    // Honest shown-as note & SKU update
    await expect(page.getByTestId('d2c-pdp-shown-chip')).toContainText('Saddle Clay');
    await expect(page.getByTestId('d2c-pdp-sku')).toContainText('NOVEL07');

    // Own Fabric credit + Ahmedabad pincode doorstep pickup
    await page.getByTestId('d2c-pdp-own-fabric-btn').click();
    await page.getByTestId('d2c-fabric-drawer').getByRole('button', { name: 'Apply Finish' }).click();
    await page.getByTestId('d2c-pdp-pincode-input').fill('380015');
    await page.getByTestId('d2c-pdp-pincode-check').click();
    await expect(page.getByTestId('d2c-pdp-pincode-status')).toContainText('Own-Fabric pickup');
  });
});
