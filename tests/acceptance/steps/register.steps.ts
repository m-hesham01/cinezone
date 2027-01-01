import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  enterCode,
  newEmail,
  post,
  register,
  VALID_PASSWORD,
  wrongCode,
  type Answer,
} from '../support/api.ts';
import { INBOX_STEP, readCode } from '../support/inbox.ts';

interface RegisterWorld {
  email: string;
  answer: Answer;
  code: string;
}

Given('no account exists for Layla', function (this: RegisterWorld) {
  this.email = newEmail();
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

Then('the answer is a generic 400', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 400);
  assert.equal(this.answer.body.code, 'INVALID_REQUEST');
});

Then('they are told it already has an account', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 409);
  assert.equal(this.answer.body.code, 'EMAIL_TAKEN');
});

const signIn = (email: string) =>
  post('login', { email, password: VALID_PASSWORD, refreshTokenIn: 'body' });

Then("Layla's password still works", async function (this: RegisterWorld) {
  const answer = await signIn(this.email);
  assert.equal(answer.status, 200);
});

async function signUp(world: RegisterWorld): Promise<void> {
  world.email = newEmail();
  await register(world.email, VALID_PASSWORD);
  world.code = await readCode(world.email);
}

Given(
  'Layla has signed up and been emailed a 6-digit code',
  INBOX_STEP,
  async function (this: RegisterWorld) {
    await signUp(this);
  },
);

Given('Layla has confirmed her account', INBOX_STEP, async function (this: RegisterWorld) {
  await signUp(this);
  await enterCode(this.email, this.code);
});

Given(
  'someone else signed up with her email since',
  INBOX_STEP,
  async function (this: RegisterWorld) {
    await register(this.email, 'password-of-a-stranger');
    this.code = await readCode(this.email, 2);
  },
);

Given(
  "Layla's email has had {int} codes this hour",
  async function (this: RegisterWorld, count: number) {
    this.email = newEmail();
    for (let sent = 0; sent < count; sent += 1) await register(this.email, VALID_PASSWORD);
  },
);

When(/^she enters the (?:newest )?code$/, async function (this: RegisterWorld) {
  this.answer = await enterCode(this.email, this.code);
});

When('a wrong code is entered {int} times', async function (this: RegisterWorld, count: number) {
  for (let tried = 0; tried < count; tried += 1) {
    this.answer = await enterCode(this.email, wrongCode(this.code));
  }
  assert.equal(this.answer.body.code, 'NEW_CODE_SENT');
});

When('she asks for a new code', async function (this: RegisterWorld) {
  this.answer = await register(this.email, VALID_PASSWORD);
});

Then('her email is confirmed and she is signed in', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 200);
  assert.ok(this.answer.body.accessToken);
  assert.ok(this.answer.body.refreshToken);
});

Then(
  /^the (?:code doesn't work again|first code no longer works)$/,
  INBOX_STEP,
  async function (this: RegisterWorld) {
    const answer = await enterCode(this.email, this.code);
    assert.equal(answer.body.code, 'CODE_NOT_VALID');
  },
);

Then('the new code in her inbox does', INBOX_STEP, async function (this: RegisterWorld) {
  const answer = await enterCode(this.email, await readCode(this.email, 2));
  assert.equal(answer.status, 200);
});

Then(
  "her email isn't confirmed, and she is told to get a new code",
  async function (this: RegisterWorld) {
    assert.equal(this.answer.body.code, 'SIGN_UP_REPLACED');
    const { body } = await signIn(this.email);
    assert.equal(body.code, 'NO_ACCOUNT');
  },
);

Then('she is asked to try again in an hour', function (this: RegisterWorld) {
  assert.equal(this.answer.status, 429);
  assert.equal(this.answer.body.code, 'TOO_MANY_CODES');
});
