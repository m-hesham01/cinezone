import { expect, test } from '@playwright/test';

test('the app says CineZone is up', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('CineZone is up and running')).toBeVisible();
});

test('the app says so when CineZone is unreachable', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.abort());
  await page.goto('/');

  await expect(page.getByText('Can’t reach CineZone. Check your connection.')).toBeVisible();
});
