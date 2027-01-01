import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { newEmail, post, VALID_PASSWORD, wrongCode, type Answer } from '../support/api.ts';
import { createConfirmedAccount, INBOX_STEP, readResetCode } from '../support/inbox.ts';

interface ResetWorld {
  email: string;
  before: Answer;
  code: string;
  answer: Answer;
}

const NEW_PASSWORD = 'a-brand-new-password';
const ATTEMPTS = 5;

const signIn = (email: string, password: string) =>
  post('login', { email, password, refreshTokenIn: 'body' });
const reset = (email: string, code: string) =>
  post('password-reset/confirm', { email, code, password: NEW_PASSWORD, refreshTokenIn: 'body' });

Given(
  'Layla is signed in and has asked to reset her password',
  INBOX_STEP,
  async function (this: ResetWorld) {
    this.email = await createConfirmedAccount();
    this.before = await signIn(this.email, VALID_PASSWORD);
    const { status } = await post('password-reset', { email: this.email });
    assert.equal(status, 202);
    this.code = await readResetCode(this.email);
  },
);

When('she enters the emailed code with a new password', async function (this: ResetWorld) {
  this.answer = await reset(this.email, this.code);
});

When('someone enters a wrong reset code {int} times', async function (this: ResetWorld, times) {
  assert.equal(times, ATTEMPTS);
  for (let attempt = 1; attempt <= times; attempt += 1) {
    this.answer = await reset(this.email, wrongCode(this.code));
  }
});

When(
  'someone asks to reset the password of an email that has no account',
  async function (this: ResetWorld) {
    this.answer = await post('password-reset', { email: newEmail() });
  },
);

Then('a new session starts', function (this: ResetWorld) {
  assert.equal(this.answer.status, 200);
  assert.ok(this.answer.body.accessToken);
  assert.ok(this.answer.body.refreshToken);
});

Then('only her new password works', async function (this: ResetWorld) {
  const [old, current] = [
    await signIn(this.email, VALID_PASSWORD),
    await signIn(this.email, NEW_PASSWORD),
  ];
  assert.equal(old.body.code, 'WRONG_PASSWORD');
  assert.equal(current.status, 200);
});

Then('the session she had before is over', async function (this: ResetWorld) {
  const { refreshToken } = this.before.body;
  const { status, body } = await post('refresh', { refreshToken });
  assert.equal(status, 401);
  assert.equal(body.code, 'SESSION_ENDED');
});

Then("that code can't be used again", async function (this: ResetWorld) {
  const { body } = await reset(this.email, this.code);
  assert.equal(body.code, 'CODE_NOT_VALID');
});

Then('she is emailed a new reset code', INBOX_STEP, async function (this: ResetWorld) {
  assert.equal(this.answer.body.code, 'NEW_CODE_SENT');
  assert.match(await readResetCode(this.email, 2), /^\d{6}$/);
});

Then('her old password still works', async function (this: ResetWorld) {
  const { status } = await signIn(this.email, VALID_PASSWORD);
  assert.equal(status, 200);
});

Then('they are told to sign up first', function (this: ResetWorld) {
  assert.equal(this.answer.status, 400);
  assert.equal(this.answer.body.code, 'NO_ACCOUNT');
});
