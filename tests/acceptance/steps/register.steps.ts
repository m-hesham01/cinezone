import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Given, Then, When } from '@cucumber/cucumber';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const VALID_PASSWORD = 'popcorn-and-trailers';
/** Far above network noise, far below the time it takes to hash a password twice. */
const SAME_TIME_MS = 500;

interface Answer {
  status: number;
  body: { message?: string; code?: string; title?: string; instance?: string };
  durationMs: number;
}

interface RegisterWorld {
  email: string;
  firstAnswer: Answer;
  answer: Answer;
  token: string;
}

async function post(path: string, input: object): Promise<Answer> {
  const startedAt = performance.now();
  const response = await fetch(`${API_URL}/api/v1/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = (await response.json()) as Answer['body'];
  const durationMs = performance.now() - startedAt;
  return { status: response.status, body, durationMs };
}

const register = (email: string, password: string) => post('register', { email, password });
const openLink = (token: string) => post('confirm-email', { token });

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
async function waitForEmail(to: string, subject: string, position = 1): Promise<string> {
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

const INBOX_STEP = { timeout: 2 * EMAIL_WAIT_MS + 5000 };

async function readToken(email: string, position = 1): Promise<string> {
  const text = await waitForEmail(email, 'Confirm your email', position);
  const token = /\/confirm-email#([\w-]+)/.exec(text)?.[1];
  assert.ok(token, 'the email has no confirmation link');
  return token;
}

async function signUp(world: RegisterWorld): Promise<void> {
  world.email = `layla-${randomUUID()}@example.com`;
  await register(world.email, VALID_PASSWORD);
  world.token = await readToken(world.email);
}

async function assertLikeMadeUp(token: string): Promise<void> {
  const [answer, madeUp] = await Promise.all([openLink(token), openLink('made-up')]);
  assert.equal(answer.status, 400);
  // The instance is the request's own ID, so it always differs.
  assert.deepEqual({ ...answer.body, instance: '' }, { ...madeUp.body, instance: '' });
}

Given('Layla has an unused confirmation link', INBOX_STEP, async function (this: RegisterWorld) {
  await signUp(this);
});

Given('Layla has confirmed her account', INBOX_STEP, async function (this: RegisterWorld) {
  await signUp(this);
  await openLink(this.token);
});

When('she opens it', async function (this: RegisterWorld) {
  this.answer = await openLink(this.token);
});

When('someone opens a made-up link', async function (this: RegisterWorld) {
  this.answer = await openLink('made-up');
});

When(
  'she registers again and opens the new link',
  INBOX_STEP,
  async function (this: RegisterWorld) {
    await register(this.email, VALID_PASSWORD);
    this.answer = await openLink(await readToken(this.email, 2));
  },
);

Then('her email is confirmed', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 200);
  assert.deepEqual(this.answer.body, { message: 'Your email is confirmed' });
});

Then(
  /^opening the (?:same link again|first link) shows the same message as a made-up link$/,
  async function (this: RegisterWorld) {
    await assertLikeMadeUp(this.token);
  },
);

Then('they see {string}', function (this: RegisterWorld, title: string) {
  assert.equal(this.answer.body.title, title);
});
