import { randomUUID } from 'node:crypto';
import { ConfirmationCodes } from '../src/application/confirmation-codes';
import { ConfirmEmail } from '../src/application/confirm-email';
import type { StartSession } from '../src/application/start-session';

const SIGNED_IN = { accessToken: 'access', refreshToken: 'refresh' };

function setUp({ triesLeft = 4, isAllowed = true, isConfirmed = true } = {}) {
  const layla = {
    id: randomUUID(),
    email: 'layla@example.com',
    passwordHash: 'hash of right',
    role: 'moviegoer' as const,
    emailConfirmation: { codeHash: 'hash of 042815', triesLeft, expiresAt: new Date() },
    createdAt: new Date(),
  };
  const users = {
    takeTry: async (email: string) => (email === layla.email ? layla : null),
    confirmEmail: jest.fn(async () => isConfirmed),
    replaceCode: jest.fn(async () => {}),
  };
  const hasher = {
    hash: async (text: string) => `hash of ${text}`,
    verify: async (text: string, hash: string) => hash === `hash of ${text}`,
  };
  const limits = { validMinutes: 10, tries: 5 };
  const codes = new ConfirmationCodes({ take: async () => isAllowed }, hasher, limits);
  const startSession = { execute: async () => SIGNED_IN } as unknown as StartSession;
  const confirmEmail = new ConfirmEmail({ users, passwords: hasher, codes, startSession });
  const confirm = (input: object = {}) =>
    confirmEmail.execute({
      email: ' Layla@example.com',
      code: '042815',
      password: 'right',
      correlationId: randomUUID(),
      ...input,
    });
  return { confirm, users, layla };
}

describe('ConfirmEmail', () => {
  it('signs in whoever has the code and the password', async () => {
    const { confirm, users, layla } = setUp();

    expect(await confirm()).toEqual(SIGNED_IN);
    expect(users.confirmEmail).toHaveBeenCalledWith(layla.id, 'hash of 042815');
  });

  it.each([
    ['a wrong code', {}, { code: '000000' }, 'code-not-valid'],
    ['an email with no code', {}, { email: 'omar@example.com' }, 'code-not-valid'],
    ["a code for someone else's sign-up", {}, { password: 'wrong' }, 'sign-up-replaced'],
  ])('confirms nothing for %s', async (_what, state, input, refusal) => {
    const { confirm, users } = setUp(state);

    expect(await confirm(input)).toBe(refusal);
    expect(users.confirmEmail).not.toHaveBeenCalled();
    expect(users.replaceCode).not.toHaveBeenCalled();
  });

  it('signs nobody in when the code was used in the meantime', async () => {
    expect(await setUp({ isConfirmed: false }).confirm()).toBe('code-not-valid');
  });

  it('still accepts the right code on the last try', async () => {
    expect(await setUp({ triesLeft: 0 }).confirm()).toEqual(SIGNED_IN);
  });

  it('emails a new code after the last wrong try', async () => {
    const { confirm, users, layla } = setUp({ triesLeft: 0 });

    expect(await confirm({ code: '000000' })).toBe('new-code-sent');
    const [user, next, outgoing] = users.replaceCode.mock.lastCall as unknown as [
      unknown,
      { codeHash: string; triesLeft: number },
      { event: { data: { code: string } } },
    ];
    expect(user).toBe(layla);
    expect(next.triesLeft).toBe(5);
    expect(next.codeHash).toBe(`hash of ${outgoing.event.data.code}`);
  });

  it('sends no more codes once the email has had its share', async () => {
    const { confirm, users } = setUp({ triesLeft: 0, isAllowed: false });

    expect(await confirm({ code: '000000' })).toBe('too-many-codes');
    expect(users.replaceCode).not.toHaveBeenCalled();
  });
});
