import { test, expect } from '@playwright/test';

test.describe('D-furn Public Showcase Landing Page (/showcase)', () => {
  test('renders all 5 showcase sections publicly without redirecting to /login and supports all interactions', async ({ page }) => {
    await page.goto('/showcase');

    // Public access check (no redirect to /login)
    await expect(page).toHaveURL(/\/showcase$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your space.');

    // Section 1: Home Product Grid swatches + Customize modal + Bag counter
    await expect(page.getByRole('heading', { name: /Signature Living/i })).toBeVisible();
    await page.getByRole('button', { name: /Select Oatmeal Linen finish/i }).click();
    await expect(page.locator('#sec-products')).toContainText('Oatmeal Linen');

    await page.getByRole('button', { name: 'Customize' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Add Custom Selection to Bag' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('hero-bag-count')).toHaveText('1');

    // Section 2: Outdoor Rigidity Macro hotspots
    await page.getByRole('button', { name: /Inspect UV-Stabilized Braided Outdoor Rope/i }).click();
    await expect(page.locator('#sec-rigidity')).toContainText('Point 02');

    // Section 3: Dual Shop the Look (Outdoor Patio <-> Living Room)
    await expect(page.locator('#sec-shop-look')).toContainText('Shaan Hexa Outdoor Daybed');
    await page.getByRole('button', { name: '02 Living Room Look' }).click();
    await expect(page.locator('#sec-shop-look')).toContainText('Serene Curve Modular Sofa');
    await page.getByRole('button', { name: 'Show All Product Links' }).click();
    await expect(page.locator('#sec-shop-look')).toContainText('Kiya Wood & Wire Table');

    // Section 4: Floating Footer scroll reveal
    await page.locator('#sec-footer').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('floating-footer-card')).toHaveClass(/is-visible/, { timeout: 3000 });

    // Responsive zero horizontal overflow check
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
