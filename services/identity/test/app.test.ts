import request from 'supertest';
import type { ConfirmEmail } from '../src/application/confirm-email';
import type { RegisterUser } from '../src/application/register-user';
import type { SignIn } from '../src/application/sign-in';
import { createApp } from '../src/http/app';

const execute = jest.fn(async () => {});
const confirm = jest.fn(async (token: string) => token === 'unused');
const signIn = jest.fn(async ({ password }: { password: string }) =>
  password === 'right' ? { accessToken: 'access', refreshToken: 'refresh' } : null,
);
const app = createApp({
  logger: { error: jest.fn() },
  health: { check: async () => {}, timeoutMs: 1000 },
  registerUser: { execute } as unknown as RegisterUser,
  confirmEmail: { execute: confirm } as unknown as ConfirmEmail,
  signIn: { execute: signIn } as unknown as SignIn,
  accessTokenSeconds: 900,
  refreshTokenDays: 7,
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
  const open = (body: object) => request(app).post('/auth/confirm-email').send(body);

  it('confirms an unused link, and answers any other with the same problem', async () => {
    const confirmed = await open({ token: 'unused' });
    const refused = await open({ token: 'used' });

    expect(confirmed.status).toBe(200);
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({ code: 'LINK_NOT_VALID' });
  });

  it.each([[{}], [{ token: { $ne: null } }], [{ token: 'x'.repeat(129) }]])(
    'refuses %j without looking it up',
    async (body) => {
      const response = await open(body);

      expect(response.status).toBe(400);
      expect(confirm).not.toHaveBeenCalled();
    },
  );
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
