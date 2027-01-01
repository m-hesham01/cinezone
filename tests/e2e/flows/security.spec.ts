import { expect, test } from '@playwright/test';

test('the content security policy blocks nothing the app needs', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByText('CineZone is up and running')).toBeVisible();

  expect(blocked).toEqual([]);
});
