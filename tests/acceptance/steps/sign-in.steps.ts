import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  enterCode,
  newEmail,
  post,
  register,
  VALID_PASSWORD,
  type Answer,
} from '../support/api.ts';
import { createConfirmedAccount, INBOX_STEP, readCode } from '../support/inbox.ts';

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

function assertRefused({ answers }: SignInWorld, code: string): void {
  assert.equal(answers[0]?.status, 400);
  assert.equal(answers[0].body.code, code);
}

Then('they are told there is no account with it yet', function (this: SignInWorld) {
  assertRefused(this, 'NO_ACCOUNT');
});

Then('they see "Invalid email or password"', function (this: SignInWorld) {
  assertRefused(this, 'WRONG_PASSWORD');
  assert.equal(this.answers[0]?.body.title, 'Invalid email or password');
});

Then(
  'she is emailed a new code, which signs her in',
  INBOX_STEP,
  async function (this: SignInWorld) {
    assertRefused(this, 'EMAIL_NOT_CONFIRMED');
    const answer = await enterCode(this.email, await readCode(this.email, 2));
    assert.equal(answer.status, 200);
    assert.ok(answer.body.accessToken);
  },
);
