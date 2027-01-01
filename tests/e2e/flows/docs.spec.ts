import { expect, test } from '@playwright/test';

// The built app shares its address with the API. The one from `pnpm app` doesn't.
const DOCS_URL = new URL('/docs', process.env.WEB_URL ?? 'http://localhost:4000').href;

test('the API docs open and can try a request, with nothing blocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(DOCS_URL);
  await expect(page.getByRole('heading', { name: 'CineZone API' })).toBeVisible();

  await page.getByText('Check whether CineZone is up').click();
  await page.getByRole('button', { name: 'Try it out' }).click();
  await page.getByRole('button', { name: 'Execute' }).click();

  await expect(page.locator('.live-responses-table tbody .response-col_status')).toContainText(
    '200',
  );
  expect(errors).toEqual([]);
});
