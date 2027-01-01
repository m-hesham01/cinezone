import { expect, test } from '@playwright/test';
import {
  createAccount,
  emailField,
  newEmail,
  PASSWORD,
  readNewestCode,
  signIn,
  signOut,
} from '../support/accounts.ts';

const SIGNED_IN = 'You’re signed in';
const NEW_PASSWORD = 'a-brand-new-password';

test('a forgotten password is replaced with an emailed code', async ({ page, browser }) => {
  const email = await createAccount(page);
  const elsewhere = await browser.newContext({ storageState: undefined });
  const otherDevice = await elsewhere.newPage();
  await otherDevice.goto('/');
  await signIn(otherDevice, email, PASSWORD);
  await expect(otherDevice.getByText(SIGNED_IN)).toBeVisible();
  await signOut(page);

  await emailField(page).fill(email);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
  await expect(emailField(page)).toHaveValue(email);
  await page.getByRole('button', { name: 'Send code' }).click();

  const save = page.getByRole('button', { name: 'Save password' });
  await save.click();
  await expect(page.getByText('Please enter all 6 digits')).toBeVisible();
  await expect(page.getByText('Use at least 10 characters')).toBeVisible();

  const code = await readNewestCode(email, 2);
  const wrong = code === '000000' ? '000001' : '000000';
  await page.getByLabel('Code').fill(wrong);
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await save.click();
  await expect(page.getByText('That code isn’t right, or has expired.')).toBeVisible();

  // The password is still there, so only the code has to be typed again.
  await page.getByLabel('Code').fill(code);
  await save.click();
  await expect(page.getByText(SIGNED_IN)).toBeVisible();

  await otherDevice.reload();
  await expect(otherDevice.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await signIn(otherDevice, email, PASSWORD);
  await expect(otherDevice.getByText('Invalid email or password')).toBeVisible();
  await signIn(otherDevice, email, NEW_PASSWORD);
  await expect(otherDevice.getByText(SIGNED_IN)).toBeVisible();
  await elsewhere.close();
});

test('asking to reset an email without an account leads to registering', async ({ page }) => {
  const email = newEmail();
  await page.goto('/forgot-password');
  await emailField(page).fill('layla');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText('Please enter a valid email address')).toBeVisible();

  await emailField(page).fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText('Looks like you don’t have an account')).toBeVisible();
  await expect(emailField(page)).toHaveValue(email);
});
