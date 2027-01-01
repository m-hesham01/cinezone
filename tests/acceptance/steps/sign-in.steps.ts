import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  newEmail,
  post,
  register,
  SAME_TIME_MS,
  VALID_PASSWORD,
  type Answer,
} from '../support/api.ts';
import { createConfirmedAccount, INBOX_STEP } from '../support/inbox.ts';

const ACCESS_TOKEN_SECONDS = 15 * 60;

interface SignInWorld {
  email: string;
  answers: Answer[];
}

async function signIn(world: SignInWorld, email: string, password: string, tokenIn = 'body') {
  const answer = await post('login', { email, password, refreshTokenIn: tokenIn });
  world.answers = [...(world.answers ?? []), answer];
}

Given(
  'Layla has an account with a confirmed email',
  INBOX_STEP,
  async function (this: SignInWorld) {
    this.email = await createConfirmedAccount();
  },
);

Given('Layla has signed up but not confirmed her email', async function (this: SignInWorld) {
  this.email = newEmail();
  await register(this.email, VALID_PASSWORD);
});

When('she signs in', async function (this: SignInWorld) {
  await signIn(this, this.email, VALID_PASSWORD);
});

When('she signs in from a browser', async function (this: SignInWorld) {
  await signIn(this, this.email, VALID_PASSWORD, 'cookie');
});

When('someone signs in with a wrong password for it', async function (this: SignInWorld) {
  await signIn(this, this.email, 'not-her-password');
});

When('someone signs in with an email that has no account', async function (this: SignInWorld) {
  await signIn(this, newEmail(), VALID_PASSWORD);
});

Then('she gets an access token that works for 15 minutes', function (this: SignInWorld) {
  const [answer] = this.answers;
  assert.equal(answer?.status, 200);
  const payload = answer.body.accessToken?.split('.')[1] ?? '';
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
  assert.equal(claims.exp - claims.iat, ACCESS_TOKEN_SECONDS);
  assert.equal(claims.role, 'moviegoer');
});

Then('she gets a refresh token', function (this: SignInWorld) {
  assert.match(this.answers[0]?.body.refreshToken ?? '', /^[\w-]{43}$/);
});

Then(
  "the refresh token only comes in a cookie that scripts can't read",
  function (this: SignInWorld) {
    const [answer] = this.answers;
    assert.equal(answer?.status, 200);
    assert.equal(answer.body.refreshToken, undefined);
    assert.match(
      answer.cookie ?? '',
      /^refresh_token=[\w-]{43};.*HttpOnly; Secure; SameSite=Strict/,
    );
  },
);

Then('both get {string} in about the same time', function (this: SignInWorld, title: string) {
  const [first, second] = this.answers;
  assert.ok(first && second);
  for (const { status, body } of [first, second]) {
    assert.equal(status, 400);
    assert.equal(body.title, title);
    assert.equal(body.code, 'SIGN_IN_FAILED');
  }
  const difference = Math.abs(first.durationMs - second.durationMs);
  assert.ok(difference < SAME_TIME_MS, `the answers were ${difference} ms apart`);
});
