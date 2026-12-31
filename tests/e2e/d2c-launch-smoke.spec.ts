import { test, expect } from '@playwright/test';

test.describe('D2C Storefront & Admin Launch Smoke', () => {
  test('public /showcase, products, and login render without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/showcase', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/showcase/);
    await expect(page.locator('#d2c-main-content')).toBeVisible();

    await page.goto('/showcase/products', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('d2c-products-grid')).toBeVisible();

    await page.goto('/showcase/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByPlaceholder('98765 43210')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('protected /inventory and /d2c/analytics redirect unauthenticated visitors to /login', async ({ page }) => {
    await page.goto('/inventory', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/d2c/analytics', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login/);
  });
});
