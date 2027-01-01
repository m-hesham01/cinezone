import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const INBOX_URL = process.env.INBOX_URL ?? 'http://localhost:8025';
const PASSWORD = 'popcorn-and-trailers';
const CHECK_YOUR_EMAIL = 'Check your email to finish signing up';
const EMAIL_NOT_VALID = 'Please enter a valid email address';
const LINK_NOT_VALID = 'This link has expired or was already used.';

async function signUp(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

async function confirm(page: Page, password: string): Promise<void> {
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Confirm email' }).click();
}

/** The path and token of the emailed link, or nothing while the email is on its way. */
async function findLink(email: string): Promise<string | undefined> {
  const found = await fetch(`${INBOX_URL}/api/v1/search?query=to:${email}`);
  const { messages } = (await found.json()) as { messages: { ID: string }[] };
  const id = messages[0]?.ID;
  if (!id) return undefined;

  const message = await fetch(`${INBOX_URL}/api/v1/message/${id}`);
  const { Text: text } = (await message.json()) as { Text: string };
  const link = /\/confirm-email#[\w-]+/.exec(text)?.[0];
  return link;
}

test('Layla signs up, confirms with her password, and the link works once', async ({ page }) => {
  const email = `layla-${randomUUID()}@example.com`;
  await signUp(page, email, PASSWORD);
  await expect(page.getByText(CHECK_YOUR_EMAIL)).toBeVisible();

  await expect.poll(() => findLink(email), { timeout: 15_000 }).toBeDefined();
  const link = (await findLink(email)) ?? '';
  await page.goto(link);
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('Please enter your password')).toBeVisible();

  await confirm(page, 'not-her-password');
  await expect(page.getByText('That isn’t the password this account was made with')).toBeVisible();

  await confirm(page, PASSWORD);
  await expect(page.getByText('Your email is confirmed')).toBeVisible();

  await page.reload();
  await confirm(page, PASSWORD);
  await expect(page.getByText(LINK_NOT_VALID)).toBeVisible();
});

test('a link without a token is not valid', async ({ page }) => {
  await page.goto('/confirm-email');

  await expect(page.getByText(LINK_NOT_VALID)).toBeVisible();
  await expect(page).toHaveTitle('Confirm your email | CineZone');

  await page.getByRole('link', { name: 'CineZone home' }).click();
  await expect(page).toHaveTitle('CineZone');
});

test('mistakes are explained before anything is sent', async ({ page }) => {
  let isSent = false;
  page.on('request', (request) => {
    if (request.url().includes('/auth/register')) isSent = true;
  });
  await signUp(page, 'layla', 'too-short');

  await expect(page.getByText(EMAIL_NOT_VALID)).toBeVisible();
  await expect(page.getByText('Use at least 10 characters')).toBeVisible();
  expect(isSent).toBe(false);
});

test('signing up can be tried again after losing the connection', async ({ page }) => {
  await page.route('**/auth/register', (route) => route.abort());
  await signUp(page, `layla-${randomUUID()}@example.com`, PASSWORD);
  await expect(page.getByText('Can’t reach CineZone. Check your connection.')).toBeVisible();

  await page.unroute('**/auth/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(CHECK_YOUR_EMAIL)).toBeVisible();
});

test('the password feedback follows every key', async ({ page }) => {
  await page.goto('/sign-up');
  const password = page.getByLabel('Password', { exact: true });
  const length = page.getByLabel('At least 10 characters: done');
  const guess = page.getByLabel('Not too easy to guess: done');

  await password.fill('password');
  await expect(page.getByText('Weak')).toBeVisible();
  await expect(length).toBeHidden();

  await password.fill('password123');
  await expect(length).toBeVisible();
  await expect(guess).toBeHidden();

  await password.fill('blue-seats');
  await expect(page.getByText('Fair')).toBeVisible();
  await expect(guess).toBeVisible();

  await password.fill('blue-seats-and-popcorn');
  await expect(page.getByText('Strong')).toBeVisible();
});

test('a mistyped email is pointed out on leaving the field, and cleared once fixed', async ({
  page,
}) => {
  await page.goto('/sign-up');
  const email = page.getByLabel('Email');
  const mistake = page.getByText(EMAIL_NOT_VALID);

  await email.fill('layla');
  await expect(mistake).toBeHidden();
  await email.blur();
  await expect(mistake).toBeVisible();

  await email.fill('layla@example.com');
  await expect(mistake).toBeHidden();
});

test('the eye shows and hides the password', async ({ page }) => {
  await page.goto('/sign-up');
  const password = page.getByLabel('Password', { exact: true });
  await password.fill(PASSWORD);
  await expect(password).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).not.toHaveAttribute('type', 'password');
  await expect(password).toHaveValue(PASSWORD);

  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
});
