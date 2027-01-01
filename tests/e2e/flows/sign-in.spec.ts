import { expect, test } from '@playwright/test';
import {
  emailField,
  newEmail,
  PASSWORD,
  passwordField,
  readNewestCode,
  signIn,
  signOut,
  signUp,
} from '../support/accounts.ts';

test('an unknown email leads to registering, and a known one back to signing in', async ({
  page,
}) => {
  const email = newEmail();
  await page.goto('/');
  await signIn(page, email, PASSWORD);
  await expect(page.getByText('Looks like you don’t have an account')).toBeVisible();
  await expect(emailField(page)).toHaveValue(email);
  expect(page.url()).not.toContain('layla');

  await passwordField(page).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Code').fill(await readNewestCode(email, 1));
  await expect(page.getByText('You’re signed in')).toBeVisible();

  await signOut(page);
  await signUp(page, email, 'another-long-password');
  await expect(page.getByText('Looks like you already have an account')).toBeVisible();
  await expect(emailField(page)).toHaveValue(email);

  await signIn(page, email, 'not-her-password');
  await expect(page.getByText('Invalid email or password')).toBeVisible();
  await signIn(page, email, PASSWORD);
  await expect(page.getByText('You’re signed in')).toBeVisible();
});

test('signing in before confirming the email asks for a new code', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email, PASSWORD);
  await readNewestCode(email, 1);

  await page.goto('/');
  await signIn(page, email, PASSWORD);
  await expect(page.getByText('Enter your code')).toBeVisible();
  await page.getByLabel('Code').fill(await readNewestCode(email, 2));
  await expect(page.getByText('You’re signed in')).toBeVisible();
});

test('mistakes are explained before anything is sent', async ({ page }) => {
  let isSent = false;
  page.on('request', (request) => {
    if (request.url().includes('/auth/login')) isSent = true;
  });
  await page.goto('/');
  await signIn(page, 'layla', '');

  await expect(page.getByText('Please enter a valid email address')).toBeVisible();
  await expect(page.getByText('Please enter your password')).toBeVisible();
  expect(isSent).toBe(false);
});

test('going between the screens keeps the email', async ({ page }) => {
  await page.goto('/');
  await emailField(page).fill('layla@example.com');
  await page.getByRole('link', { name: 'Register instead' }).click();
  await expect(page.getByText('Create an account to keep your tickets')).toBeVisible();
  await expect(emailField(page)).toHaveValue('layla@example.com');

  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(emailField(page)).toHaveValue('layla@example.com');
});
