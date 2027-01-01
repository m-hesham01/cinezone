import { expect, test } from '@playwright/test';

test('the home page shows no warning while CineZone is up', async ({ page }) => {
  const health = page.waitForResponse('**/api/v1/health');
  await page.goto('/');

  expect((await health).status()).toBe(200);
  await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible();
  await expect(page.getByText(/trouble|reach CineZone/)).toBeHidden();
});

test('the app says so when CineZone is unreachable', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.abort());
  await page.goto('/');

  await expect(page.getByText('Can’t reach CineZone. Check your connection.')).toBeVisible();
});
