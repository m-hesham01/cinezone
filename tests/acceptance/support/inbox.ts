import assert from 'node:assert/strict';
import { newEmail, openLink, register, VALID_PASSWORD } from './api.ts';

const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025';
export const EMAIL_WAIT_MS = 15_000;

/** Emails arrive a moment after the answer, so this keeps looking for a while. */
export async function waitForEmail(to: string, subject: string, position = 1): Promise<string> {
  const query = new URLSearchParams({ query: `to:"${to}" subject:"${subject}"` });
  const deadline = Date.now() + EMAIL_WAIT_MS;
  while (Date.now() < deadline) {
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?${query}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    // The newest comes first, so this is the email that arrived in that position.
    const email = messages.at(-position);
    if (email) {
      const response = await fetch(`${MAILPIT_URL}/api/v1/message/${email.ID}`);
      const { Text: text } = (await response.json()) as { Text: string };
      return text;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No email "${subject}" arrived`);
}

export const INBOX_STEP = { timeout: 2 * EMAIL_WAIT_MS + 5000 };

export async function readToken(email: string, position = 1): Promise<string> {
  const text = await waitForEmail(email, 'Confirm your email', position);
  const token = /\/confirm-email#([\w-]+)/.exec(text)?.[1];
  assert.ok(token, 'the email has no confirmation link');
  return token;
}

/** Signs up and confirms the email, as most people with an account have. */
export async function createConfirmedAccount(): Promise<string> {
  const email = newEmail();
  await register(email, VALID_PASSWORD);
  await openLink(await readToken(email));
  return email;
}
