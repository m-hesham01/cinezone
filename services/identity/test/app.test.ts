import request from 'supertest';
import type { ConfirmEmail } from '../src/application/confirm-email';
import type { RegisterUser } from '../src/application/register-user';
import type { RefreshSession } from '../src/application/refresh-session';
import type { SignIn } from '../src/application/sign-in';
import type { SignOut } from '../src/application/sign-out';
import { createApp } from '../src/http/app';

const execute = jest.fn(async () => {});
const confirm = jest.fn(async ({ token, password }: { token: string; password: string }) => {
  if (token !== 'unused') return 'link-not-valid';
  return password === 'right'
    ? { accessToken: 'access', refreshToken: 'refresh' }
    : 'wrong-password';
});
const signIn = jest.fn(async ({ password }: { password: string }) =>
  password === 'right' ? { accessToken: 'access', refreshToken: 'refresh' } : null,
);
const refresh = jest.fn(async ({ refreshToken }: { refreshToken: string }) =>
  refreshToken === 'unused' ? { accessToken: 'access', refreshToken: 'next' } : null,
);
const signOut = jest.fn(async () => {});
const app = createApp({
  logger: { error: jest.fn() },
  health: { check: async () => {}, timeoutMs: 1000 },
  registerUser: { execute } as unknown as RegisterUser,
  confirmEmail: { execute: confirm } as unknown as ConfirmEmail,
  signIn: { execute: signIn } as unknown as SignIn,
  refreshSession: { execute: refresh } as unknown as RefreshSession,
  signOut: { execute: signOut } as unknown as SignOut,
  lifetimes: { accessTokenSeconds: 900, refreshTokenDays: 7 },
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
  const open = (input: object) =>
    request(app)
      .post('/auth/confirm-email')
      .send({ token: 'unused', password: 'right', refreshTokenIn: 'cookie', ...input });

  it('signs in whoever has both the link and the password', async () => {
    const response = await open({});

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ accessToken: 'access', expiresInSeconds: 900 });
    expect(response.headers['set-cookie']).toEqual([expect.stringMatching(/^refresh_token=/)]);
  });

  it.each([
    [{ token: 'used' }, 'LINK_NOT_VALID'],
    [{ password: 'wrong' }, 'WRONG_PASSWORD'],
  ])('signs nobody in with %j', async (input, code) => {
    const response = await open(input);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code });
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it.each([
    { token: undefined },
    { token: { $ne: null } },
    { token: 'x'.repeat(129) },
    { password: undefined },
  ])('refuses %j without looking it up', async (input) => {
    const response = await open(input);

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
        /^refresh_token=refresh; Max-Age=604800; Path=\/api\/v1\/auth;.*HttpOnly; Secure; SameSite=Strict$/,
      ),
    ]);
  });

  it('answers a wrong password with a generic problem', async () => {
    const response = await login({ refreshTokenIn: 'cookie', password: 'wrong' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'SIGN_IN_FAILED',
      title: 'Email or password is incorrect',
    });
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
