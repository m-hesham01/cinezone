import { expect, test } from '@playwright/test';

test('the content security policy blocks nothing the app needs', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  await page.goto('/sign-up');
  await expect(page.getByRole('heading', { name: 'Save your seat' })).toBeVisible();

  const loadedFonts = () =>
    page.evaluate(() =>
      [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family),
    );
  await expect.poll(async () => (await loadedFonts()).join()).toContain('Antonio');

  expect(blocked).toEqual([]);
});
