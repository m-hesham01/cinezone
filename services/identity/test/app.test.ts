import request from 'supertest';
import type { ConfirmEmail, Refusal } from '../src/application/confirm-email';
import type { RegisterUser } from '../src/application/register-user';
import type { RefreshSession } from '../src/application/refresh-session';
import type {
  RequestPasswordReset,
  ResetRequestResult,
} from '../src/application/request-password-reset';
import type { ResetPassword, ResetRefusal } from '../src/application/reset-password';
import type { SignIn, SignInRefusal } from '../src/application/sign-in';
import type { SignOut } from '../src/application/sign-out';
import type { SignedIn } from '../src/application/start-session';
import { createApp } from '../src/http/app';

const execute = jest.fn(async () => 'accepted');
const confirm = jest.fn(async (): Promise<SignedIn | Refusal> => ({
  accessToken: 'access',
  refreshToken: 'refresh',
  isRemembered: true,
}));
const signIn = jest.fn<Promise<SignedIn | SignInRefusal>, [object]>(async () => ({
  accessToken: 'access',
  refreshToken: 'refresh',
  isRemembered: true,
}));
const refresh = jest.fn(async ({ refreshToken }: { refreshToken: string }) =>
  refreshToken === 'unused'
    ? { accessToken: 'access', refreshToken: 'next', isRemembered: true }
    : null,
);
const signOut = jest.fn(async () => {});
const requestReset = jest.fn(async (): Promise<ResetRequestResult> => 'sent');
const resetPassword = jest.fn(async (): Promise<SignedIn | ResetRefusal> => ({
  accessToken: 'access',
  refreshToken: 'refresh',
  isRemembered: true,
}));
const app = createApp({
  logger: { error: jest.fn() },
  health: { check: async () => {}, timeoutMs: 1000 },
  registerUser: { execute } as unknown as RegisterUser,
  confirmEmail: { execute: confirm } as unknown as ConfirmEmail,
  signIn: { execute: signIn } as unknown as SignIn,
  refreshSession: { execute: refresh } as unknown as RefreshSession,
  signOut: { execute: signOut } as unknown as SignOut,
  requestReset: { execute: requestReset } as unknown as RequestPasswordReset,
  resetPassword: { execute: resetPassword } as unknown as ResetPassword,
  lifetimes: { accessTokenSeconds: 900, cookieDays: 400 },
});
const valid = { email: 'layla@example.com', password: 'a-long-password' };

beforeEach(() => jest.clearAllMocks());

describe('GET /health', () => {
  it('answers ok without revealing the framework', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });
});

describe('POST /auth/register', () => {
  it.each([
    ['too-many-codes', 429, 'TOO_MANY_CODES'],
    ['email-taken', 409, 'EMAIL_TAKEN'],
  ])('explains %s', async (result, status, code) => {
    execute.mockResolvedValueOnce(result);
    const response = await request(app).post('/auth/register').send(valid);

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
  });

  it('passes the registration on with the request ID', async () => {
    const response = await request(app).post('/auth/register').send(valid);

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ message: 'Check your email to finish signing up' });
    const correlationId = response.headers['x-request-id'];
    expect(execute).toHaveBeenCalledWith({ ...valid, correlationId });
  });

  it.each([
    ['a bad email', { ...valid, email: 'layla' }],
    ['a short password', { ...valid, password: 'too-short' }],
    ['a huge password', { ...valid, password: 'x'.repeat(129) }],
    ['a query operator', { ...valid, email: { $ne: null } }],
    ['a role', { ...valid, role: 'admin' }],
  ])('refuses %s', async (_what, body) => {
    const response = await request(app).post('/auth/register').send(body);

    expect(response.status).toBe(400);
    expect(execute).not.toHaveBeenCalled();
  });
});

describe('POST /auth/confirm-email', () => {
  const valid = { email: 'layla@example.com', code: '042815', password: 'right' };
  const enter = (input: object) =>
    request(app)
      .post('/auth/confirm-email')
      .send({ ...valid, refreshTokenIn: 'cookie', ...input });

  it('signs in whoever has the right code', async () => {
    const response = await enter({});

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ accessToken: 'access', expiresInSeconds: 900 });
    expect(response.headers['set-cookie']).toEqual([expect.stringMatching(/^refresh_token=/)]);
  });

  it.each([
    ['code-not-valid', 400, 'CODE_NOT_VALID'],
    ['new-code-sent', 400, 'NEW_CODE_SENT'],
    ['sign-up-replaced', 400, 'SIGN_UP_REPLACED'],
    ['too-many-codes', 429, 'TOO_MANY_CODES'],
  ] as const)('explains %s and signs nobody in', async (refusal, status, code) => {
    confirm.mockResolvedValueOnce(refusal);
    const response = await enter({});

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it.each([
    { code: undefined },
    { code: { $ne: null } },
    { code: '12345' },
    { code: '12345a' },
    { code: '1234567' },
    { password: undefined },
    { email: 'layla' },
  ])('refuses %j without using up an attempt', async (input) => {
    const response = await enter(input);

    expect(response.status).toBe(400);
    expect(confirm).not.toHaveBeenCalled();
  });
});

describe('POST /auth/login', () => {
  const login = (input: object) =>
    request(app)
      .post('/auth/login')
      .send({ email: 'layla@example.com', password: 'right', ...input });

  it('gives phones both tokens in the body, which nothing may store', async () => {
    const response = await login({ refreshTokenIn: 'body' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: 'access',
      expiresInSeconds: 900,
      refreshToken: 'refresh',
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it('keeps the refresh token out of reach of scripts in browsers', async () => {
    const response = await login({ refreshTokenIn: 'cookie' });

    expect(response.body).toEqual({ accessToken: 'access', expiresInSeconds: 900 });
    expect(response.headers['set-cookie']).toEqual([
      expect.stringMatching(
        /^refresh_token=refresh; Max-Age=34560000; Path=\/api\/v1\/auth;.*HttpOnly; Secure; SameSite=Strict$/,
      ),
    ]);
  });

  it('remembers people unless they ask not to be', async () => {
    await login({ refreshTokenIn: 'cookie' });
    expect(signIn).toHaveBeenLastCalledWith(expect.objectContaining({ keepSignedIn: true }));

    await login({ refreshTokenIn: 'cookie', keepSignedIn: false });
    expect(signIn).toHaveBeenLastCalledWith(expect.objectContaining({ keepSignedIn: false }));
  });

  it('gives a cookie that ends with the browser when they ask not to be', async () => {
    const forgotten = { accessToken: 'access', refreshToken: 'refresh', isRemembered: false };
    signIn.mockResolvedValueOnce(forgotten);
    const response = await login({ refreshTokenIn: 'cookie', keepSignedIn: false });

    expect(response.headers['set-cookie']?.[0]).toMatch(/^refresh_token=refresh; Path/);
    expect(response.headers['set-cookie']?.[0]).not.toMatch(/Max-Age|Expires/);
  });

  it.each([
    ['no-account', 400, 'NO_ACCOUNT'],
    ['wrong-password', 400, 'WRONG_PASSWORD'],
    ['code-sent', 400, 'EMAIL_NOT_CONFIRMED'],
    ['too-many-codes', 429, 'TOO_MANY_CODES'],
  ] as const)('explains %s and signs nobody in', async (refusal, status, code) => {
    signIn.mockResolvedValueOnce(refusal);
    const response = await login({ refreshTokenIn: 'cookie' });

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it.each([{}, { refreshTokenIn: 'url' }, { refreshTokenIn: 'body', password: { $ne: null } }])(
    'refuses %j without checking it',
    async (input) => {
      const response = await login(input);

      expect(response.status).toBe(400);
      expect(signIn).not.toHaveBeenCalled();
    },
  );
});

describe('POST /auth/refresh', () => {
  const ask = () => request(app).post('/auth/refresh');
  const CLEARED = [
    expect.stringMatching(/^refresh_token=; Path=\/api\/v1\/auth; Expires=Thu, 01 Jan/),
  ];

  it('answers a cookie with a cookie, and never in the body', async () => {
    const response = await ask().set('Cookie', 'theme=dark; refresh_token=unused').send({});

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ accessToken: 'access', expiresInSeconds: 900 });
    expect(response.headers['set-cookie']).toEqual([
      expect.stringMatching(/^refresh_token=next;.*HttpOnly; Secure; SameSite=Strict$/),
    ]);
  });

  it('answers a phone in the body', async () => {
    const response = await ask().send({ refreshToken: 'unused' });

    expect(response.body).toMatchObject({ refreshToken: 'next' });
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it.each(['refresh_token=used', 'other=1', ''])(
    'asks to sign in again and clears the cookie for "%s"',
    async (cookie) => {
      const response = await ask().set('Cookie', cookie).send({});

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ code: 'SESSION_ENDED' });
      expect(response.headers['set-cookie']).toEqual(CLEARED);
    },
  );

  it('signs out the session in the cookie, and answers the same without one', async () => {
    const out = () => request(app).post('/auth/logout');
    const withCookie = await out().set('Cookie', 'refresh_token=unused').send({});
    const without = await out().send({});

    expect(signOut.mock.calls).toEqual([['unused']]);
    expect(withCookie.headers['set-cookie']).toEqual(CLEARED);
    expect(without.status).toBe(200);
    expect(without.body).toEqual(withCookie.body);
  });
});

describe('resetting a password', () => {
  const email = 'layla@example.com';
  const ask = (input: object) => request(app).post('/auth/password-reset').send(input);
  const confirm = (input: object = {}) =>
    request(app)
      .post('/auth/password-reset/confirm')
      .send({ ...valid, code: '042815', refreshTokenIn: 'cookie', ...input });

  it('says a code is on its way', async () => {
    const response = await ask({ email });

    expect(response.status).toBe(202);
    expect(requestReset).toHaveBeenCalledWith({ email, correlationId: expect.any(String) });
  });

  it.each([
    ['no-account', 400, 'NO_ACCOUNT'],
    ['too-many-codes', 429, 'TOO_MANY_CODES'],
  ] as const)('explains %s', async (result, status, code) => {
    requestReset.mockResolvedValueOnce(result);
    const response = await ask({ email });

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
  });

  it('signs in with the new password, and remembers the device', async () => {
    const response = await confirm();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ accessToken: 'access', expiresInSeconds: 900 });
    expect(response.headers['set-cookie']?.[0]).toMatch(/^refresh_token=refresh; Max-Age/);
    expect(resetPassword).toHaveBeenCalledWith(expect.objectContaining({ keepSignedIn: true }));
  });

  it.each([
    ['code-not-valid', 400, 'CODE_NOT_VALID'],
    ['new-code-sent', 400, 'NEW_CODE_SENT'],
    ['too-many-codes', 429, 'TOO_MANY_CODES'],
  ] as const)('explains %s and signs nobody in', async (refusal, status, code) => {
    resetPassword.mockResolvedValueOnce(refusal);
    const response = await confirm();

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it.each([
    { password: 'too-short' },
    { code: '12345' },
    { code: { $ne: null } },
    { role: 'admin' },
  ])('refuses %j without checking it', async (input) => {
    const response = await confirm(input);

    expect(response.status).toBe(400);
    expect(resetPassword).not.toHaveBeenCalled();
  });
});
