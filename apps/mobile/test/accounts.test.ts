import {
  findEmailMistakes,
  findNewPasswordMistake,
  findSignInMistakes,
  findSignUpMistakes,
  requestPasswordReset,
  signUp,
} from '../src/accounts';

const API = 'http://gateway.test';
const fetchMock = jest.spyOn(globalThis, 'fetch');
const answer = (status: number, body: object = {}) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));

afterAll(() => fetchMock.mockRestore());

describe('findSignUpMistakes', () => {
  it('finds none in a valid sign-up, even with spaces around the email', () => {
    expect(findSignUpMistakes({ email: ' layla@example.com ', password: 'harder-one' })).toEqual(
      {},
    );
  });

  it.each([
    ['layla', 'harder-one', { email: 'Please enter a valid email address' }],
    ['layla@example.com', 'short-one', { password: 'Use at least 10 characters' }],
    ['layla@example.com', 'long-one-'.repeat(15), { password: 'Use at most 128 characters' }],
    ['layla@example.com', 'Qwertyuiop', { password: 'Choose a password that is harder to guess' }],
  ])('explains what is wrong with %s and its password', (email, password, mistakes) => {
    expect(findSignUpMistakes({ email, password })).toEqual(mistakes);
  });
});

describe('signUp', () => {
  const account = { email: ' layla@example.com', password: 'a-long-password' };

  it('tells when the email has an account', async () => {
    answer(409, { code: 'EMAIL_TAKEN' });

    expect(await signUp(API, account)).toBe('email-taken');
  });

  it('tells when the email has had too many codes', async () => {
    answer(429, { code: 'TOO_MANY_CODES' });

    expect(await signUp(API, account)).toBe('too-many-codes');
  });

  it('sends the email without the spaces around it', async () => {
    answer(202);
    await signUp(API, account);

    const [url, request] = fetchMock.mock.lastCall ?? [];
    expect(url).toBe(`${API}/api/v1/auth/register`);
    expect(JSON.parse(String(request?.body))).toEqual({ ...account, email: 'layla@example.com' });
  });

  it('fails when the server refuses', async () => {
    answer(503);

    await expect(signUp(API, account)).rejects.toThrow('503');
  });
});

it('signing in only needs a real email and any password', () => {
  expect(findSignInMistakes({ email: 'layla@example.com', password: 'short' })).toEqual({});
  expect(findSignInMistakes({ email: 'layla', password: '' })).toEqual({
    email: 'Please enter a valid email address',
    password: 'Please enter your password',
  });
});

describe('resetting a password', () => {
  it.each([
    [202, {}, 'code-sent'],
    [400, { code: 'NO_ACCOUNT' }, 'no-account'],
    [429, { code: 'TOO_MANY_CODES' }, 'too-many-codes'],
  ])('reads a %i answer with %j', async (status, body, result) => {
    answer(status, body);

    expect(await requestPasswordReset(API, ' layla@example.com')).toBe(result);
    expect(JSON.parse(String(fetchMock.mock.lastCall?.[1]?.body))).toEqual({
      email: 'layla@example.com',
    });
  });

  it('checks the email and the new password apart from each other', () => {
    expect(findEmailMistakes({ email: 'layla@example.com' })).toEqual({});
    expect(findEmailMistakes({ email: 'layla' })).toEqual({
      email: 'Please enter a valid email address',
    });
    expect(findNewPasswordMistake('blue-seats')).toBeUndefined();
    expect(findNewPasswordMistake('short')).toBe('Use at least 10 characters');
    expect(findNewPasswordMistake('Qwertyuiop')).toBe('Choose a password that is harder to guess');
  });
});
