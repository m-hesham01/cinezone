import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Given, Then, When } from '@cucumber/cucumber';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const VALID_PASSWORD = 'popcorn-and-trailers';
/** Far above network noise, far below the time it takes to hash a password twice. */
const SAME_TIME_MS = 500;

interface Answer {
  status: number;
  body: { message?: string; code?: string };
  durationMs: number;
}

interface RegisterWorld {
  email: string;
  firstAnswer: Answer;
  answer: Answer;
}

async function register(email: string, password: string): Promise<Answer> {
  const startedAt = performance.now();
  const response = await fetch(`${API_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = (await response.json()) as Answer['body'];
  const durationMs = performance.now() - startedAt;
  return { status: response.status, body, durationMs };
}

Given('no account exists for Layla', function (this: RegisterWorld) {
  this.email = `layla-${randomUUID()}@example.com`;
});

Given('an account exists for Layla', async function (this: RegisterWorld) {
  this.email = `layla-${randomUUID()}@example.com`;
  this.firstAnswer = await register(this.email, VALID_PASSWORD);
});

When('she registers with a valid password', async function (this: RegisterWorld) {
  this.answer = await register(this.email, VALID_PASSWORD);
});

When('someone registers with that email', async function (this: RegisterWorld) {
  this.answer = await register(this.email.toUpperCase(), 'another-password');
});

When(
  'someone registers with the email {string} and the password {string}',
  async function (this: RegisterWorld, email: string, password: string) {
    this.answer = await register(email, password);
  },
);

Then('she sees {string}', function (this: RegisterWorld, message: string) {
  assert.equal(this.answer.status, 202);
  assert.deepEqual(this.answer.body, { message });
});

Then(
  'they see the same {string} message, in about the same time',
  function (this: RegisterWorld, message: string) {
    const difference = Math.abs(this.answer.durationMs - this.firstAnswer.durationMs);
    assert.deepEqual(this.answer.body, { message });
    assert.deepEqual(this.answer.body, this.firstAnswer.body);
    assert.equal(this.answer.status, this.firstAnswer.status);
    assert.ok(difference < SAME_TIME_MS, `the answers were ${difference} ms apart`);
  },
);

Then('the answer is a generic 400', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 400);
  assert.equal(this.answer.body.code, 'INVALID_REQUEST');
});

const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025';
const EMAIL_WAIT_MS = 15_000;

/** Emails arrive a moment after the answer, so this keeps looking for a while. */
async function waitForEmail(to: string, subject: string): Promise<string> {
  const query = new URLSearchParams({ query: `to:"${to}" subject:"${subject}"` });
  const deadline = Date.now() + EMAIL_WAIT_MS;
  while (Date.now() < deadline) {
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?${query}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const [email] = messages;
    if (email) {
      const response = await fetch(`${MAILPIT_URL}/api/v1/message/${email.ID}`);
      const { Text: text } = (await response.json()) as { Text: string };
      return text;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No email "${subject}" arrived`);
}

Then(
  'a confirmation link reaches her inbox',
  { timeout: EMAIL_WAIT_MS + 5000 },
  async function (this: RegisterWorld) {
    const text = await waitForEmail(this.email, 'Confirm your email');
    assert.match(text, /\/confirm-email#[\w-]{43}/);
  },
);

Then(
  'she gets an email saying someone tried to sign up with her address',
  { timeout: EMAIL_WAIT_MS + 5000 },
  async function (this: RegisterWorld) {
    const text = await waitForEmail(this.email, 'Someone tried to sign up');
    assert.doesNotMatch(text, /http/);
  },
);
