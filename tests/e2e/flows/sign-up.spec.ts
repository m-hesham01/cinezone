import { expect, test } from '@playwright/test';
import { newEmail, PASSWORD, readNewestCode, signUp } from '../support/accounts.ts';

const ENTER_YOUR_CODE = 'Enter your code';
const EMAIL_NOT_VALID = 'Please enter a valid email address';

test('Layla signs up, asks for a new code, and pastes it', async ({ page }) => {
  await page.clock.install();
  const email = newEmail();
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
  await expect(page.getByText('You’re signed in')).toBeVisible();
});

test('a copied code can be pasted with a button', async ({ page }) => {
  let copied = 'see you at 7';
  await page.exposeFunction('readCopied', () => copied);
  await page.addInitScript('navigator.clipboard.readText = () => window.readCopied()');
  const email = newEmail();
  await signUp(page, email, PASSWORD);

  const paste = page.getByRole('button', { name: 'Paste code' });
  await paste.click();
  await expect(page.getByText('Copy the 6-digit code from the email first')).toBeVisible();

  copied = `Your code is ${await readNewestCode(email, 1)}`;
  await paste.click();
  await expect(page.getByText('You’re signed in')).toBeVisible();
});

test('the cursor stays in sight, which iPhones need to offer Paste', async ({ page }) => {
  await signUp(page, newEmail(), PASSWORD);
  const field = page.getByLabel('Code');
  await expect(field).toBeFocused();

  await expect(field).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
  const [box, screen] = [await field.boundingBox(), page.viewportSize()];
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(screen?.width ?? 0);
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
  await signUp(page, newEmail(), PASSWORD);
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

test('the outline goes around the whole password box, eye included', async ({ page }) => {
  await page.goto('/sign-up');
  const field = page.getByLabel('Password', { exact: true });
  const box = field.locator('..');
  await expect(box).not.toHaveCSS('outline-style', 'solid');

  await field.focus();
  await expect(box).toHaveCSS('outline-style', 'solid');
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(box.getByRole('button', { name: 'Show password' })).toBeVisible();

  await field.blur();
  await expect(box).not.toHaveCSS('outline-style', 'solid');
});
