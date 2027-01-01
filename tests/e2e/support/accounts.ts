import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

const INBOX_URL = process.env.INBOX_URL ?? 'http://localhost:8025';
export const PASSWORD = 'popcorn-and-trailers';

/** The app keeps the screen someone came from, hidden, so these only find what can be seen. */
export const emailField = (page: Page) => page.getByLabel('Email').filter({ visible: true });
export const passwordField = (page: Page) =>
  page.getByLabel('Password', { exact: true }).filter({ visible: true });

export const newEmail = () => `layla-${randomUUID()}@example.com`;

export async function signUp(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Register instead' }).click();
  // Both screens can be seen for a moment, and the first one's fields would be found.
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeHidden();
  await emailField(page).fill(email);
  await passwordField(page).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

/** From the sign-in screen, wherever it was reached from. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await emailField(page).fill(email);
  await passwordField(page).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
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
export async function readNewestCode(email: string, count: number): Promise<string> {
  const arrived = async () => (await findCodes(email)).length;
  await expect.poll(arrived, { timeout: 15_000 }).toBe(count);
  const [newest = ''] = await findCodes(email);
  return newest;
}

/** Signs up in this browser, which stays signed in. */
export async function createAccount(page: Page): Promise<string> {
  const email = newEmail();
  await signUp(page, email, PASSWORD);
  await page.getByLabel('Code').fill(await readNewestCode(email, 1));
  await expect(page.getByText('You’re signed in')).toBeVisible();
  return email;
}
