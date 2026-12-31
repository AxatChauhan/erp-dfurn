import { test, expect } from '@playwright/test';

test.describe("D'furn Launch Full-Stack E2E (Storefront, Desktop ERP, Delivery & /app)", () => {
  test('Public D2C storefront pages load cleanly with zero page errors and zero horizontal overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const url of ['/showcase', '/showcase/products', '/showcase/sets', '/showcase/about', '/showcase/help']) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#d2c-main-content')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      expect(overflow, `Horizontal overflow detected on ${url}`).toBe(false);
    }

    expect(pageErrors).toEqual([]);
  });

  test('Super Admin logs in and accesses Desktop ERP modules including Delivery & Job Orders', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login', { waitUntil: 'networkidle' });
    const userField = page.getByPlaceholder('e.g. admin');
    await userField.fill('admin');
    await expect(userField).toHaveValue('admin');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/(dashboard|clients|lead-engine)/, { timeout: 20000 });

    for (const route of ['/dashboard', '/d2c/logistics', '/job-orders', '/inventory', '/d2c/analytics', '/d2c/orders']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
    }

    // Verify Delivery & Installation Execute modal opens cleanly
    await page.goto('/d2c/logistics', { waitUntil: 'domcontentloaded' });
    const execBtn = page.getByRole('button', { name: /Execute/i }).first();
    if (await execBtn.isVisible()) {
      await execBtn.click();
      await expect(page.getByText(/6-Point Room Installation Checklist/i)).toBeVisible();
      await page.getByRole('button', { name: 'Close' }).click();
    }

    expect(pageErrors).toEqual([]);
  });

  test('Super Admin mobile /app Command Center, Delivery Hub & all ERP modules render cleanly on mobile', async ({ page }) => {
    test.setTimeout(90_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto('/login', { waitUntil: 'networkidle' });
    const userField = page.getByPlaceholder('e.g. admin');
    await userField.fill('admin');
    await expect(userField).toHaveValue('admin');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/(dashboard|clients|lead-engine)/, { timeout: 20000 });

    for (const route of [
      '/app',
      '/app/delivery',
      '/app/orders',
      '/app/jobs',
      '/app/enquiries',
      '/app/quotations',
      '/app/clients',
      '/app/leads',
      '/app/inventory',
      '/app/products',
      '/app/hrm',
      '/app/d2c',
      '/app/users',
      '/app/more',
    ]) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.getByText("D'FURN", { exact: true })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      expect(overflow, `Mobile horizontal overflow on ${route}`).toBe(false);
    }

    // Verify interactive Delivery & Installation execution sheet in /app/delivery
    await page.goto('/app/delivery', { waitUntil: 'domcontentloaded' });
    const execBtn = page.getByRole('button', { name: /Execute/i }).first();
    if (await execBtn.isVisible()) {
      await execBtn.click();
      await expect(page.getByText('Installation Checklist')).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });
});
