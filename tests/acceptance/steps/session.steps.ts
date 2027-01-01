import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { post, VALID_PASSWORD, type Answer } from '../support/api.ts';
import { createConfirmedAccount, INBOX_STEP } from '../support/inbox.ts';

interface SessionWorld {
  email: string;
  first: Answer;
  otherDevice: Answer;
  answer: Answer;
}

const signIn = (email: string, refreshTokenIn: 'body' | 'cookie') =>
  post('login', { email, password: VALID_PASSWORD, refreshTokenIn });

const refresh = ({ body: { refreshToken } }: Answer) => post('refresh', { refreshToken });

/** What a browser would send back: the name and value, without the cookie's settings. */
const cookieOf = ({ cookie }: Answer) => cookie?.split(';')[0] ?? '';

function assertSignedOut({ status, body }: Answer): void {
  assert.equal(status, 401);
  assert.equal(body.code, 'SESSION_ENDED');
  assert.equal(body.title, 'Please sign in again.');
}

Given('Layla is signed in', INBOX_STEP, async function (this: SessionWorld) {
  this.email = await createConfirmedAccount();
  this.first = await signIn(this.email, 'body');
});

Given('Layla signed in from a browser', INBOX_STEP, async function (this: SessionWorld) {
  this.email = await createConfirmedAccount();
  this.first = await signIn(this.email, 'cookie');
});

Given('she is signed in on another device', async function (this: SessionWorld) {
  this.otherDevice = await signIn(this.email, 'body');
});

Given('her refresh token was already used once', async function (this: SessionWorld) {
  this.answer = await refresh(this.first);
  assert.equal(this.answer.status, 200);
});

When('the app calls the API with her refresh token', async function (this: SessionWorld) {
  this.answer = await refresh(this.first);
});

When('anyone presents it again', async function (this: SessionWorld) {
  assertSignedOut(await refresh(this.first));
});

When('the browser sends her cookie back', async function (this: SessionWorld) {
  this.answer = await post('refresh', {}, cookieOf(this.first));
});

When('she signs out', async function (this: SessionWorld) {
  const { refreshToken } = this.first.body;
  this.answer = await post('logout', { refreshToken });
  assert.deepEqual(this.answer.body, { message: 'You are signed out' });
});

When('anyone presents a made-up refresh token', async function (this: SessionWorld) {
  this.answer = await post('refresh', { refreshToken: 'made-up' });
});

Then('she gets a new access token and a new refresh token', function (this: SessionWorld) {
  const { status, body } = this.answer;
  assert.equal(status, 200);
  assert.ok(body.accessToken);
  assert.match(body.refreshToken ?? '', /^[\w-]{43}$/);
  assert.notEqual(body.refreshToken, this.first.body.refreshToken);
});

Then('she gets a new access token, and a new cookie', function (this: SessionWorld) {
  const { status, body } = this.answer;
  assert.equal(status, 200);
  assert.ok(body.accessToken);
  assert.equal(body.refreshToken, undefined);
  assert.match(cookieOf(this.answer), /^refresh_token=[\w-]{43}$/);
  assert.notEqual(cookieOf(this.answer), cookieOf(this.first));
});

Then(
  /^(?:the old|that session's) refresh token no longer works$/,
  async function (this: SessionWorld) {
    assertSignedOut(await refresh(this.first));
  },
);

Then('every token from that sign-in stops working', async function (this: SessionWorld) {
  assertSignedOut(await refresh(this.answer));
});

Then('her other device stays signed in', async function (this: SessionWorld) {
  const answer = await refresh(this.otherDevice);
  assert.equal(answer.status, 200);
});

Then('they are told to sign in again', function (this: SessionWorld) {
  assertSignedOut(this.answer);
});
