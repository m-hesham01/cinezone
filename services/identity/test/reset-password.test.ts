import { randomUUID } from 'node:crypto';
import { ConfirmationCodes } from '../src/application/confirmation-codes';
import { RequestPasswordReset } from '../src/application/request-password-reset';
import { ResetPassword, type PasswordResetStore } from '../src/application/reset-password';
import type { StartSession } from '../src/application/start-session';
import type { EmailedCode, User } from '../src/domain/user';

const SIGNED_IN = { accessToken: 'access', refreshToken: 'refresh', isRemembered: true };
const layla: User = {
  id: randomUUID(),
  email: 'layla@example.com',
  passwordHash: 'hash of old',
  role: 'moviegoer',
  emailConfirmation: null,
  createdAt: new Date(),
};

function setUp({ attemptsLeft = 4, isAllowed = true, isChanged = true, account = layla } = {}) {
  const reset = { codeHash: 'hash of 042815', attemptsLeft, expiresAt: new Date() };
  const findByEmail = async (email: string) => (email === account.email ? account : null);
  const saveResetCode = jest.fn<Promise<void>, [string, EmailedCode, { event: { data: unknown } }]>(
    async () => {},
  );
  const changePassword = jest.fn<
    Promise<boolean>,
    Parameters<PasswordResetStore['changePassword']>
  >(async () => isChanged);
  const passwords = {
    hash: async (text: string) => `hash of ${text}`,
    verify: async (text: string, hash: string) => hash === `hash of ${text}`,
  };
  const limits = { validMinutes: 10, attempts: 5 };
  const codes = new ConfirmationCodes({ take: async () => isAllowed }, passwords, limits);
  const requestReset = new RequestPasswordReset({ findByEmail }, { saveResetCode }, codes);
  const start = jest.fn(async () => SIGNED_IN);
  const resetPassword = new ResetPassword({
    resets: {
      takeResetAttempt: async (email) => (email === layla.email ? { user: layla, reset } : null),
      changePassword,
    },
    passwords,
    requestReset,
    startSession: { execute: start } as unknown as StartSession,
  });
  const correlationId = randomUUID();
  const ask = (email: string) => requestReset.execute({ email, correlationId });
  const confirm = (input: object = {}) =>
    resetPassword.execute({
      email: ' Layla@example.com',
      code: '042815',
      password: 'new',
      keepSignedIn: true,
      correlationId,
      ...input,
    });
  return { ask, confirm, saveResetCode, changePassword, start };
}

describe('RequestPasswordReset', () => {
  it('emails a code and keeps only its hash', async () => {
    const { ask, saveResetCode } = setUp();

    expect(await ask(' Layla@Example.com')).toBe('sent');
    const [userId, saved, { event }] = saveResetCode.mock.lastCall!;
    const { code, ...data } = event.data as { code: string };
    expect(userId).toBe(layla.id);
    expect(data).toEqual({ kind: 'reset-password', userId: layla.id, to: layla.email });
    expect(saved).toMatchObject({ codeHash: `hash of ${code}`, attemptsLeft: 5 });
  });

  const waiting = { codeHash: 'hash', attemptsLeft: 5, expiresAt: new Date() };
  it.each([
    ['an unknown email', {}, 'omar@example.com', 'no-account'],
    [
      'an email nobody confirmed',
      { account: { ...layla, emailConfirmation: waiting } },
      layla.email,
      'no-account',
    ],
    ['an email that had its share', { isAllowed: false }, layla.email, 'too-many-codes'],
  ])('sends nothing to %s', async (_what, state, email, result) => {
    const { ask, saveResetCode } = setUp(state);

    expect(await ask(email)).toBe(result);
    expect(saveResetCode).not.toHaveBeenCalled();
  });
});

describe('ResetPassword', () => {
  it('saves the hash of the new password, records it and signs in', async () => {
    const { confirm, changePassword, start } = setUp();

    expect(await confirm()).toEqual(SIGNED_IN);
    const [{ event, ...change }] = changePassword.mock.lastCall!;
    expect(change).toEqual({
      userId: layla.id,
      codeHash: 'hash of 042815',
      passwordHash: 'hash of new',
    });
    expect(event).toMatchObject({
      topic: 'system.audit.v1',
      event: { data: { kind: 'password-reset', actorId: layla.id } },
    });
    expect(JSON.stringify(event)).not.toContain(layla.email);
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ isRemembered: true }));
  });

  it.each([
    ['a wrong code', {}, { code: '000000' }, 'code-not-valid'],
    ['an email with no code', {}, { email: 'omar@example.com' }, 'code-not-valid'],
    ['the last wrong attempt', { attemptsLeft: 0 }, { code: '000000' }, 'new-code-sent'],
    [
      'the last wrong attempt of the hour',
      { attemptsLeft: 0, isAllowed: false },
      { code: '000000' },
      'too-many-codes',
    ],
  ])('changes nothing for %s', async (_what, state, input, refusal) => {
    const { confirm, changePassword, saveResetCode } = setUp(state);

    expect(await confirm(input)).toBe(refusal);
    expect(changePassword).not.toHaveBeenCalled();
    expect(saveResetCode).toHaveBeenCalledTimes(refusal === 'new-code-sent' ? 1 : 0);
  });

  it('signs nobody in when the code was used in the meantime', async () => {
    const { confirm, start } = setUp({ isChanged: false });

    expect(await confirm()).toBe('code-not-valid');
    expect(start).not.toHaveBeenCalled();
  });
});
