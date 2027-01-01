import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const INBOX_URL = process.env.INBOX_URL ?? 'http://localhost:8025';
const PASSWORD = 'popcorn-and-trailers';
const ENTER_YOUR_CODE = 'Enter your code';
const EMAIL_NOT_VALID = 'Please enter a valid email address';

async function signUp(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

/** The codes emailed so far, newest first. */
async function findCodes(email: string): Promise<string[]> {
  const found = await fetch(`${INBOX_URL}/api/v1/search?query=to:${email}`);
  const { messages } = (await found.json()) as { messages: { ID: string }[] };
  const codes = messages.map(async ({ ID: id }) => {
    const message = await fetch(`${INBOX_URL}/api/v1/message/${id}`);
    const { Text: text } = (await message.json()) as { Text: string };
    const code = /^\d{6}$/m.exec(text)?.[0] ?? '';
    return code;
  });
  const result = await Promise.all(codes);
  return result;
}

/** Waits for this many codes to arrive, and answers the newest. */
async function readNewestCode(email: string, count: number): Promise<string> {
  const arrived = async () => (await findCodes(email)).length;
  await expect.poll(arrived, { timeout: 15_000 }).toBe(count);
  const [newest = ''] = await findCodes(email);
  return newest;
}

test('Layla signs up, asks for a new code, and pastes it', async ({ page }) => {
  await page.clock.install();
  const email = `layla-${randomUUID()}@example.com`;
  await signUp(page, email, PASSWORD);
  await expect(page.getByText(ENTER_YOUR_CODE)).toBeVisible();
  const first = await readNewestCode(email, 1);

  const field = page.getByLabel('Code');
  await field.fill('12ab3');
  await expect(field).toHaveValue('123');
  // A tap anywhere on the boxes carries on after the last digit.
  for (const [y, digit] of [
    [3, '4'],
    [30, '5'],
    [57, '6'],
  ] as const) {
    await field.click({ position: { x: 130, y } });
    await page.keyboard.press('Backspace');
    await page.keyboard.type(digit);
    await expect(field).toHaveValue(`12${digit}`);
  }
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('Please enter all 6 digits')).toBeVisible();

  const waiting = page.getByRole('button', { name: /^Resend code in 0:\d\d$/ });
  await expect(waiting).toBeDisabled();
  await page.clock.fastForward('01:00');
  await page.getByRole('button', { name: 'Resend code', exact: true }).click();
  await expect(page.getByText('We’ve emailed a new code')).toBeVisible();
  await expect(waiting).toBeDisabled();
  const second = await readNewestCode(email, 2);
  test.skip(first === second, 'the two random codes happen to be the same');

  await field.fill(first);
  await expect(page.getByText('That code isn’t right, or has expired.')).toBeVisible();

  await field.fill(`${second.slice(0, 3)} ${second.slice(3)}`);
  await expect(page.getByText('Your email is confirmed')).toBeVisible();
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
  await expect(page.getByText(ENTER_YOUR_CODE)).toBeVisible();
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
