import { expect, test } from '@playwright/test';

const BASE = 'http://localhost:3000';

test.describe('D\'furn D2C Showcase (/showcase)', () => {
  test.setTimeout(60000);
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
    await expect(async () => {
      const midBg = await nav.locator('> div').first().evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(midBg).toBe('rgba(0, 0, 0, 0)');
    }).toPass({ timeout: 1200 });

    // Scroll down hides navbar, scroll up reveals
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(180);
    await expect(nav).toHaveAttribute('data-hidden', 'true');

    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(180);
    await expect(nav).toHaveAttribute('data-hidden', 'false');
  });

  test('home sections, continuous motion without pause clutter, and inert loop clone render cleanly', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase`);

    await expect(page.getByTestId('d2c-room-wipe-hero')).toBeVisible();
    await expect(page.getByTestId('d2c-hero-room-state')).toBeVisible();
    await expect(page.getByTestId('d2c-hero-furnished-pct')).toBeVisible();
    await expect(page.getByTestId('d2c-category-accordion')).toBeVisible();
    await expect(page.getByTestId('d2c-rigidity-section')).toHaveCount(0);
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
    await expect(journey.locator('img')).toHaveCount(6);
    await expect(journey.getByRole('button', { name: 'Installed by Us' })).toBeVisible();

    await expect(page.getByTestId('d2c-accordion-pause')).toHaveCount(0);
    await expect(page.getByTestId('d2c-marquee-pause')).toHaveCount(0);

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

  test('PDP continuous looping gallery (no pause), Inspect Craft frosted popups, weaves/ropes customization on woven piece, and related strip work', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products/woven-chair`);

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

    // Linear PDP customization (always visible: Weaves & Rope + Frame & Cushion on outdoor woven piece)
    await page.getByRole('button', { name: /Flat Wicker \(12mm\)/i }).click();
    await page.getByRole('button', { name: 'Select rope color Terracotta Clay' }).click();
    await page.getByRole('button', { name: 'AkzoNobel Matte Black', exact: true }).click();
    await expect(page.getByTestId('d2c-pdp-config-summary')).toContainText('Flat Wicker (12mm) (Terracotta Clay)');

    await page.getByTestId('d2c-pdp-toggle-fabric').click();
    await expect(page.getByTestId('d2c-pdp-toggle-fabric')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('d2c-draped-fabric-stage')).toBeVisible();
    await expect(page.getByTestId('d2c-pdp-dimensions')).toBeVisible();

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

  test('login OTP sign-in persists session in Account sheet and reduced motion keeps content visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${BASE}/showcase`);
    await expect(page.getByTestId('d2c-intro-overlay')).toBeHidden();
    await expect(page.getByTestId('d2c-room-wipe-hero')).toBeVisible();

    await page.goto(`${BASE}/showcase/login`);
    const testMobile = `9${String(Date.now()).slice(-9)}`;
    await page.locator('#d2c-login-mobile').fill(testMobile);
    await page.getByTestId('d2c-login-submit').click();

    const otpInput = page.locator('#d2c-login-otp');
    await expect(otpInput).toBeVisible();
    const hintBox = page.locator('text=Dev sandbox OTP').locator('..');
    const otpCode = (await hintBox.locator('strong').innerText()).trim();
    await otpInput.fill(otpCode);
    await page.getByTestId('d2c-verify-otp-submit').click();

    await expect(page).toHaveURL(/\/showcase\/account/, { timeout: 15000 });
    await page.getByTestId('d2c-nav-account').filter({ visible: true }).click();
    await expect(page.getByTestId('d2c-account-sheet')).toContainText(testMobile);
  });

  test('post-hero sections fit 1280x720 with zero overlap, snap smoothly, and leave footer unsnapped', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase`);

    // (a) Post-hero full-screen Home stages fit <= 720px at 1280x720
    for (const tid of [
      'd2c-category-accordion',
      'd2c-bestsellers',
      'd2c-craft-proof-stage',
      'd2c-brand-story-stage',
      'd2c-customization-section',
    ]) {
      const box = await page.getByTestId(tid).boundingBox();
      expect(box).toBeTruthy();
      expect(box!.height).toBeLessThanOrEqual(720);
    }

    // Verify scrolling advances the Handcrafting Morph Showcase and Storyline chapters automatically
    const craftSection = page.getByTestId('d2c-craft-proof-reel');
    const craftTop = await craftSection.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y + 420, behavior: 'instant' }), craftTop);
    await page.waitForTimeout(200);
    await expect(craftSection).toContainText('STAGE 02 / 04');

    const storySection = page.getByTestId('d2c-brand-story-section');
    const storyTop = await storySection.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y + 460, behavior: 'instant' }), storyTop);
    await page.waitForTimeout(200);
    await expect(storySection).toContainText('02 / 04');

    // (c) Wheel scroll inside post-hero snaps to next section; continuous scrub inside journey moves freely without discrete snap jumps
    const catTop = await page.getByTestId('d2c-category-accordion').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    const bestTop = await page.getByTestId('d2c-bestsellers').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), catTop);
    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, 120);
    await expect(async () => {
      const snappedY = await page.evaluate(() => Math.round(window.scrollY));
      expect(Math.abs(snappedY - bestTop)).toBeLessThanOrEqual(8);
    }).toPass({ timeout: 2500 });

    const journeyCardBox = await page.getByTestId('d2c-journey-card').boundingBox();
    expect(journeyCardBox).toBeTruthy();
    expect(journeyCardBox!.width).toBeLessThanOrEqual(960);
    expect(journeyCardBox!.height).toBeLessThan(680);
    expect(Math.abs(journeyCardBox!.x + journeyCardBox!.width / 2 - 640)).toBeLessThanOrEqual(24);

    const journeyTop = await page.getByTestId('d2c-process-journey').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), journeyTop);
    await expect(page.getByTestId('d2c-journey-intro-headline')).toBeVisible();
    await page.evaluate((y) => window.scrollTo({ top: y + 180, behavior: 'instant' }), journeyTop);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(260);
    const jProgress = Number(await page.getByTestId('d2c-journey-progress').getAttribute('aria-valuenow'));
    expect(jProgress).toBeGreaterThan(5);
    expect(jProgress).toBeLessThan(40);
    await expect(page.getByTestId('d2c-journey-intro-headline')).toBeHidden();
    await expect(page.getByTestId('d2c-process-journey').getByRole('button', { name: 'Installed by Us' })).toBeVisible();

    const footerTop = await page.getByTestId('d2c-footer').first().evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y + 40, behavior: 'instant' }), footerTop);
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(450);
    const afterFooterScrollY = await page.evaluate(() => Math.round(window.scrollY));
    expect(afterFooterScrollY).toBeGreaterThanOrEqual(footerTop + 40);
  });

  test('Hybrid PDP Customizer updates SKU, live price, 17 fabric catalogue drawer, L-shape mirror, and Ahmedabad Own-Fabric pickup', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products/olive-sofa`);

    // Always made-to-order (no ready-to-ship / in-stock split), Customize button replaces SKU in sticky bar, Fit bar always visible
    await expect(page.getByTestId('d2c-sticky-customize-jump')).toBeVisible();
    await expect(page.getByTestId('d2c-pdp-dispatch-badge')).toContainText('Made to order');
    await expect(page.getByTestId('d2c-pdp-fit-card')).toBeVisible();

    // Indoor sofa NEVER shows Weaves & Rope or metal Powder Coats (and timber + cushion appear linearly without hidden tabs)
    await expect(page.getByRole('button', { name: /Flat Wicker/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Powder Coat/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Smoked Walnut/i }).first()).toBeVisible();

    // Switch to L-Shape Sectional + Right orientation -> swaps real L-Shape image & mirrors
    await page.getByTestId('d2c-pdp-size-l').click();
    await page.getByTestId('d2c-pdp-chaise-right').click();
    await expect(page.getByTestId('d2c-pdp-sku')).toContainText('DF-OLIVES-L-R-');
    await expect(page.getByTestId('d2c-pdp-live-price')).toContainText('89,500');
    const stageSrcAfterL = await page
      .getByTestId('d2c-pdp-craft-stage')
      .locator('img')
      .first()
      .getAttribute('src');
    expect(stageSrcAfterL).toContain('olive-sofa-l.jpg');

    // Unified upfront swatches + Simple fabric drawer with crisp unblurred Piece/Cloth live preview
    await page.getByRole('button', { name: 'Select Warm Camel (Couture Velvet)' }).click();
    await expect(page.getByTestId('d2c-pdp-shown-chip')).toContainText('Warm Camel');

    await page.getByTestId('d2c-open-fabric-drawer').click();
    const drawer = page.getByTestId('d2c-fabric-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('img').first()).toBeVisible();
    await drawer.getByRole('button', { name: 'Saddle Clay' }).click();
    await drawer.getByRole('button', { name: 'Done' }).click();
    await expect(drawer).toBeHidden();

    await expect(page.getByTestId('d2c-pdp-shown-chip')).toContainText('Saddle Clay');
    await expect(page.getByTestId('d2c-pdp-sku')).toContainText('NOVEL07');

    // Trust architecture checks on PDP + Footer charter modal + sticky left column stays visible mid-customizer scroll
    await expect(page.getByTestId('d2c-pdp-order-assurances')).toBeVisible();
    await page.locator('#d2c-pdp-pincode').scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const leftColBox = await page.getByTestId('d2c-pdp-left-col').boundingBox();
    expect(leftColBox).toBeTruthy();
    expect(leftColBox!.y).toBeGreaterThanOrEqual(40);
    expect(leftColBox!.y).toBeLessThan(320);

    // Scroll-sequenced accordions open/close sequentially on scroll then release cleanly
    const accTrack = page.getByTestId('d2c-pdp-accordions-track');
    const accTop = await accTrack.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y + 80, behavior: 'instant' }), accTop);
    await page.waitForTimeout(200);
    await expect(accTrack.getByRole('button', { name: 'Materials & care' })).toHaveAttribute('aria-expanded', 'true');
    await expect(accTrack.getByRole('button', { name: 'Dimensions' })).toHaveAttribute('aria-expanded', 'false');

    await page.evaluate((y) => window.scrollTo({ top: y + 660, behavior: 'instant' }), accTop);
    await page.waitForTimeout(200);
    await expect(accTrack.getByRole('button', { name: 'Delivery' })).toHaveAttribute('aria-expanded', 'false');

    const craftPillars = page.getByTestId('d2c-pdp-craft-pillars');
    await craftPillars.scrollIntoViewIfNeeded();
    await expect(craftPillars).toBeVisible();
    await craftPillars.getByRole('button', { name: 'Double-Stitched Seams', exact: true }).click();
    await expect(craftPillars).toContainText('Careful machine stitching');

    // Photo inside sticky craft stage sits cleanly below sticky purchase bar without top-edge clipping
    const stickyBar = await page.getByTestId('d2c-pdp-sticky-bar').boundingBox();
    const craftPhoto = await craftPillars.locator('img').first().boundingBox();
    expect(stickyBar && craftPhoto).toBeTruthy();
    expect(craftPhoto!.y).toBeGreaterThanOrEqual(stickyBar!.y + stickyBar!.height);

    // Dimensions section fits cleanly inside screen height below sticky bar and snaps smoothly on scroll
    const dimsSec = page.getByTestId('d2c-pdp-dimensions');
    const dimsBox = await dimsSec.boundingBox();
    expect(dimsBox).toBeTruthy();
    expect(dimsBox!.height).toBeLessThanOrEqual(736);
    const dimsTop = await dimsSec.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    await page.evaluate((y) => window.scrollTo({ top: y - 220, behavior: 'instant' }), dimsTop);
    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, 120);
    await expect(async () => {
      const topAfterSnap = await dimsSec.evaluate((el) => Math.round(el.getBoundingClientRect().top));
      expect(topAfterSnap).toBeGreaterThanOrEqual(52);
      expect(topAfterSnap).toBeLessThanOrEqual(80);
    }).toPass({ timeout: 2500 });

    await expect(page.getByTestId('d2c-warranty-card')).toContainText('5 Years');

    await page.getByTestId('d2c-footer-warranty-trigger').click();
    const charterModal = page.getByTestId('d2c-trust-policy-modal');
    await expect(charterModal).toBeVisible();
    await expect(charterModal).toContainText('Rust-Proof Aluminum');
    await charterModal.getByRole('button', { name: 'Close ownership charter' }).click();
    await expect(charterModal).toBeHidden();

    // Foreground sheet overlaps sticky gallery photos cleanly on scroll
    await page.evaluate(() => window.scrollTo({ top: 240, behavior: 'instant' }));
    await page.waitForTimeout(150);
    const overlapCheck = await page.evaluate(() => {
      const car = document.querySelector('[data-testid="d2c-pdp-carousel"]')?.getBoundingClientRect();
      const sheet = document.querySelector('[data-testid="d2c-pdp-sheet"]')?.getBoundingClientRect();
      if (!car || !sheet) return null;
      return { carTop: car.top, carBottom: car.bottom, sheetTop: sheet.top };
    });
    expect(overlapCheck).toBeTruthy();
    expect(overlapCheck!.carTop).toBeGreaterThanOrEqual(-4);
    expect(overlapCheck!.sheetTop).toBeLessThan(overlapCheck!.carBottom - 40);

    // Own Fabric credit toggles inline cleanly + Ahmedabad pincode doorstep pickup
    await page.getByTestId('d2c-pdp-own-fabric-btn').click();
    await page.getByTestId('d2c-pdp-pincode-input').fill('380015');
    await page.getByTestId('d2c-pdp-pincode-check').click();
    await expect(page.getByTestId('d2c-pdp-pincode-status')).toContainText('Own-Fabric pickup');
  });

  test('Online checkout flow verifies pincode tier, places DFW order, and completes sandbox payment', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dfurn_d2c_intro_seen', '1'));
    await page.goto(`${BASE}/showcase/products/olive-sofa`);

    await page.getByTestId('d2c-pdp-add-to-cart').click();
    await expect(page.getByTestId('d2c-cart-drawer')).toBeVisible();
    await page.getByTestId('d2c-bag-online-checkout').click();
    await expect(page).toHaveURL(/\/showcase\/checkout$/, { timeout: 15000 });

    await page.getByTestId('d2c-checkout-pincode').fill('380009');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(page.locator('text=Lead time:')).toBeVisible({ timeout: 10000 });

    await page.getByPlaceholder('Full Name *').fill('E2E Test Buyer');
    await page.getByPlaceholder('10-Digit Mobile Number *').fill('9898989898');
    await page.getByPlaceholder('House / Flat / Street Address *').fill('402 Studio Residency');
    await page.getByPlaceholder('City *').fill('Ahmedabad');
    await page.getByTestId('d2c-checkout-place-order').click();

    await expect(page).toHaveURL(/\/showcase\/checkout\/pay\?orderId=DFW-/, { timeout: 15000 });
    await page.getByTestId('d2c-sandbox-pay-success').click();
    await expect(page).toHaveURL(/\/showcase\/order\/DFW-/, { timeout: 15000 });
    await expect(page.getByTestId('d2c-order-tracking-id')).toContainText('DFW-', { timeout: 15000 });
  });
});
