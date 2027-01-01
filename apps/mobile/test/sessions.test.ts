import { createLock } from '../src/lock';
import { Sessions } from '../src/sessions';

const API = 'http://gateway.test';
const fetchMock = jest.spyOn(globalThis, 'fetch');
const answer = (status: number, body: object = {}) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
const lastSent = () => JSON.parse(String(fetchMock.mock.lastCall?.[1]?.body));

beforeEach(() => fetchMock.mockReset());
afterAll(() => fetchMock.mockRestore());

const inBrowser = () => new Sessions(API, { lock: createLock() });

function onPhone(saved: string | null = null) {
  const phone = { token: saved };
  const tokenStore = {
    read: async () => phone.token,
    save: async (token: string) => void (phone.token = token),
    clear: async () => void (phone.token = null),
  };
  const sessions = new Sessions(API, { lock: createLock(), tokenStore });
  return { phone, sessions };
}

const layla = { email: ' layla@example.com', password: 'short', keepSignedIn: true };
const confirmation = { ...layla, email: 'layla@example.com', code: '042815' };

describe('signing in', () => {
  it.each([
    [200, {}, 'signed-in'],
    [400, { code: 'NO_ACCOUNT' }, 'no-account'],
    [400, { code: 'WRONG_PASSWORD' }, 'wrong-password'],
    [400, { code: 'EMAIL_NOT_CONFIRMED' }, 'code-sent'],
    [429, { code: 'TOO_MANY_CODES' }, 'too-many-codes'],
  ])('reads a %i answer with %j', async (status, body, result) => {
    answer(status, body);

    expect(await inBrowser().signIn(layla)).toBe(result);
  });

  it('asks browsers for a cookie, and passes on the choice to stay signed in', async () => {
    answer(200);
    await inBrowser().signIn({ ...layla, keepSignedIn: false });

    const email = 'layla@example.com';
    const sent = { email, password: 'short', keepSignedIn: false, refreshTokenIn: 'cookie' };
    expect(lastSent()).toEqual(sent);
  });

  it('keeps the token on a phone, and only when it worked', async () => {
    const { phone, sessions } = onPhone();
    answer(400, { code: 'WRONG_PASSWORD' });
    await sessions.signIn(layla);
    expect(phone.token).toBeNull();

    answer(200, { refreshToken: 'first' });
    await sessions.signIn(layla);
    expect(phone.token).toBe('first');
    expect(lastSent()).toMatchObject({ refreshTokenIn: 'body' });
  });
});

describe('confirming an email', () => {
  it.each([
    [200, {}, 'signed-in'],
    [400, { code: 'CODE_NOT_VALID' }, 'code-not-valid'],
    [400, { code: 'NEW_CODE_SENT' }, 'new-code-sent'],
    [400, { code: 'SIGN_UP_REPLACED' }, 'sign-up-replaced'],
    [429, { code: 'TOO_MANY_CODES' }, 'too-many-codes'],
  ])('reads a %i answer with %j', async (status, body, result) => {
    answer(status, body);

    expect(await inBrowser().confirmEmail(confirmation)).toBe(result);
  });

  it('does not call a code wrong when it could not be checked', async () => {
    answer(503, { code: 'UNAVAILABLE' });

    await expect(inBrowser().confirmEmail(confirmation)).rejects.toThrow('503');
  });
});

describe('resetting a password', () => {
  const reset = { email: 'layla@example.com', code: '042815', password: 'blue-seats' };

  it('keeps the token of the new session', async () => {
    const { phone, sessions } = onPhone();
    answer(200, { refreshToken: 'first' });

    expect(await sessions.resetPassword(reset)).toBe('signed-in');
    expect(lastSent()).toEqual({ ...reset, refreshTokenIn: 'body' });
    expect(phone.token).toBe('first');
  });

  it.each([
    [400, 'CODE_NOT_VALID', 'code-not-valid'],
    [400, 'NEW_CODE_SENT', 'new-code-sent'],
    [429, 'TOO_MANY_CODES', 'too-many-codes'],
  ])('reads a %i answer with %s', async (status, code, result) => {
    answer(status, { code });

    expect(await inBrowser().resetPassword(reset)).toBe(result);
  });
});

describe('picking up the session', () => {
  it('swaps the token of a phone for the next one', async () => {
    const { phone, sessions } = onPhone('first');
    answer(200, { refreshToken: 'second' });

    expect(await sessions.restore()).toBe('signed-in');
    expect(lastSent()).toEqual({ refreshToken: 'first' });
    expect(phone.token).toBe('second');
  });

  it('asks nothing when a phone has no token', async () => {
    expect(await onPhone().sessions.restore()).toBe('signed-out');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forgets a token that no longer works', async () => {
    const { phone, sessions } = onPhone('ended');
    answer(401, { code: 'SESSION_ENDED' });

    expect(await sessions.restore()).toBe('signed-out');
    expect(phone.token).toBeNull();
  });

  it('keeps the token when CineZone cannot be reached', async () => {
    const { phone, sessions } = onPhone('first');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    await expect(sessions.restore()).rejects.toThrow('Network');
    expect(phone.token).toBe('first');
  });

  it('never uses one token twice, even when asked twice at once', async () => {
    const { sessions } = onPhone('first');
    answer(200, { refreshToken: 'second' });
    answer(200, { refreshToken: 'third' });
    await Promise.all([sessions.restore(), sessions.restore()]);

    const sent = fetchMock.mock.calls.map(([, request]) => JSON.parse(String(request?.body)));
    expect(sent).toEqual([{ refreshToken: 'first' }, { refreshToken: 'second' }]);
  });

  it('leaves it to the cookie in browsers', async () => {
    answer(401, { code: 'SESSION_ENDED' });

    expect(await inBrowser().restore()).toBe('signed-out');
    expect(lastSent()).toEqual({});
    expect(fetchMock.mock.lastCall?.[1]).toMatchObject({ credentials: 'include' });
  });
});

describe('signing out', () => {
  it('ends the session and forgets its token', async () => {
    const { phone, sessions } = onPhone('first');
    answer(200);
    await sessions.signOut();

    expect(lastSent()).toEqual({ refreshToken: 'first' });
    expect(phone.token).toBeNull();
  });

  it('stays signed in when CineZone cannot be reached, so it can be tried again', async () => {
    const { phone, sessions } = onPhone('first');
    answer(503);

    await expect(sessions.signOut()).rejects.toThrow('503');
    expect(phone.token).toBe('first');
  });
});

it('gives up on an answer that never comes', async () => {
  jest.useFakeTimers();
  fetchMock.mockImplementationOnce(
    (_url, request) =>
      new Promise((_resolve, reject) => {
        request?.signal?.addEventListener('abort', () => reject(new Error('gave up')));
      }),
  );
  const attempt = expect(inBrowser().restore()).rejects.toThrow('gave up');
  await jest.advanceTimersByTimeAsync(15_000);

  await attempt;
  jest.useRealTimers();
});
