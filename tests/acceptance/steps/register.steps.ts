import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  newEmail,
  openLink,
  post,
  register,
  SAME_TIME_MS,
  VALID_PASSWORD,
  type Answer,
} from '../support/api.ts';
import { EMAIL_WAIT_MS, INBOX_STEP, readToken, waitForEmail } from '../support/inbox.ts';

interface RegisterWorld {
  email: string;
  firstAnswer: Answer;
  answer: Answer;
  token: string;
}

Given('no account exists for Layla', function (this: RegisterWorld) {
  this.email = newEmail();
});

Given('an account exists for Layla', async function (this: RegisterWorld) {
  this.email = newEmail();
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

async function signUp(world: RegisterWorld): Promise<void> {
  world.email = newEmail();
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

When('she opens it and enters her password', async function (this: RegisterWorld) {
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

Then('her email is confirmed and she is signed in', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 200);
  assert.ok(this.answer.body.accessToken);
  assert.ok(this.answer.body.refreshToken);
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

const STRANGERS_PASSWORD = 'password-of-a-stranger';

Given(
  'someone signed up again with her email before she confirmed it',
  INBOX_STEP,
  async function (this: RegisterWorld) {
    await register(this.email, STRANGERS_PASSWORD);
    this.token = await readToken(this.email, 2);
  },
);

When('she opens the newest link and enters her own password', async function (this: RegisterWorld) {
  this.answer = await openLink(this.token);
});

Then("the email isn't confirmed", function (this: RegisterWorld) {
  assert.equal(this.answer.status, 400);
  assert.equal(this.answer.body.code, 'WRONG_PASSWORD');
});

Then('nobody can sign in with either password', async function (this: RegisterWorld) {
  for (const password of [VALID_PASSWORD, STRANGERS_PASSWORD]) {
    const answer = await post('login', { email: this.email, password, refreshTokenIn: 'body' });
    assert.equal(answer.body.code, 'SIGN_IN_FAILED');
  }
});
