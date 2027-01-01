import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  emailField,
  newEmail,
  PASSWORD,
  readNewestCode,
  signIn,
  signOut,
  signUp,
} from '../support/accounts.ts';

const SIGNED_IN = 'You’re signed in';
const SECONDS_PER_DAY = 86_400;
/** What Playwright gives for a cookie that the browser forgets when it is closed. */
const UNTIL_CLOSED = -1;

async function createAccount(page: Page): Promise<string> {
  const email = newEmail();
  await signUp(page, email, PASSWORD);
  await page.getByLabel('Code').fill(await readNewestCode(email, 1));
  await expect(page.getByText(SIGNED_IN)).toBeVisible();
  return email;
}

async function findCookieEnd(context: BrowserContext): Promise<number | undefined> {
  const cookies = await context.cookies();
  const cookie = cookies.find(({ name }) => name === 'refresh_token');
  return cookie?.expires;
}

test('signing up keeps people signed in until they sign out', async ({ page, context }) => {
  await createAccount(page);
  const daysLeft = ((await findCookieEnd(context)) ?? 0) / SECONDS_PER_DAY - Date.now() / 864e5;
  expect(daysLeft).toBeGreaterThan(390);

  await page.reload();
  await expect(page.getByText(SIGNED_IN)).toBeVisible();
  // There is nothing to sign up for any more.
  await page.goto('/sign-up');
  await expect(page.getByText(SIGNED_IN)).toBeVisible();

  await signOut(page);
  await expect(emailField(page)).toHaveValue('');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(await findCookieEnd(context)).toBeUndefined();
});

test('unticking "Keep me signed in" ends the session with the browser', async ({
  page,
  context,
}) => {
  const email = await createAccount(page);
  await signOut(page);

  const keep = page.getByRole('checkbox', { name: 'Keep me signed in' });
  await expect(keep).toBeChecked();
  await keep.click();
  await expect(keep).not.toBeChecked();
  await signIn(page, email, PASSWORD);
  await expect(page.getByText(SIGNED_IN)).toBeVisible();
  expect(await findCookieEnd(context)).toBe(UNTIL_CLOSED);

  await page.reload();
  await expect(page.getByText(SIGNED_IN)).toBeVisible();
  expect(await findCookieEnd(context)).toBe(UNTIL_CLOSED);
});

test('two tabs opened at once both stay signed in', async ({ page, context }) => {
  await createAccount(page);
  const tabs = [page, await context.newPage(), await context.newPage()];
  await Promise.all(tabs.map((tab) => tab.goto('/')));

  for (const tab of tabs) await expect(tab.getByText(SIGNED_IN)).toBeVisible();
  await page.reload();
  await expect(page.getByText(SIGNED_IN)).toBeVisible();
});

test('losing the connection signs nobody out', async ({ page }) => {
  await createAccount(page);
  await page.route('**/auth/logout', (route) => route.abort());
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('Can’t reach CineZone. Check your connection.')).toBeVisible();

  await page.route('**/auth/refresh', (route) => route.abort());
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.unroute('**/auth/refresh');
  await expect(page.getByText(SIGNED_IN)).toBeVisible({ timeout: 10_000 });
});
