import { randomUUID } from 'node:crypto';
import type { OutgoingEvent } from '@cinezone/contracts';
import { SignIn } from '../src/application/sign-in';
import type { SendNewCode } from '../src/application/send-new-code';
import { StartSession } from '../src/application/start-session';
import { hashToken } from '../src/domain/one-time-token';
import type { RefreshToken } from '../src/domain/refresh-token';
import type { User } from '../src/domain/user';

const layla: User = {
  id: randomUUID(),
  email: 'layla@example.com',
  passwordHash: 'hash of right',
  role: 'moviegoer',
  emailConfirmation: null,
  createdAt: new Date(),
};

function setUp(account: User = layla, sent: 'sent' | 'too-many-codes' = 'sent') {
  const start = jest.fn<Promise<void>, [RefreshToken, OutgoingEvent]>(async () => {});
  const sendNewCode = { execute: jest.fn(async () => sent) };
  const signIn = new SignIn({
    accounts: { findByEmail: async (email) => (email === account.email ? account : null) },
    passwords: { verify: async (password, hash) => hash === `hash of ${password}` },
    sendNewCode: sendNewCode as unknown as SendNewCode,
    startSession: new StartSession(
      { sign: async ({ id }) => `access token of ${id}` },
      { start },
      { forgottenAfterDays: 1, usedTokensKeptDays: 30 },
    ),
  });
  const execute = (email: string, password: string, keepSignedIn = true) =>
    signIn.execute({ email, password, keepSignedIn, correlationId: randomUUID() });
  return { execute, start, sendNewCode };
}

describe('SignIn', () => {
  it('starts a session, keeps only the hash of its token, and records it', async () => {
    const { execute, start } = setUp();
    const signedIn = await execute(' Layla@Example.com', 'right');
    if (typeof signedIn === 'string') throw new Error(signedIn);

    const [token, outgoing] = start.mock.lastCall ?? [];
    expect(signedIn.accessToken).toBe(`access token of ${layla.id}`);
    expect(token).toMatchObject({ userId: layla.id, usedAt: null });
    expect(token?.tokenHash).toBe(hashToken(signedIn.refreshToken));
    expect(outgoing).toMatchObject({
      topic: 'system.audit.v1',
      event: { data: { kind: 'sign-in', actorId: layla.id } },
    });
    expect(JSON.stringify(outgoing)).not.toContain(layla.email);
  });

  it.each([
    [true, null],
    [false, expect.any(Date)],
  ])('sets an end only when not asked to keep them signed in (%s)', async (keep, expiresAt) => {
    const { execute, start } = setUp();

    expect(await execute(layla.email, 'right', keep)).toMatchObject({ isRemembered: keep });
    expect(start.mock.lastCall?.[0]).toMatchObject({ isRemembered: keep, expiresAt });
  });

  const waiting = { codeHash: 'hash', attemptsLeft: 5, expiresAt: new Date() };
  const unconfirmed = { ...layla, emailConfirmation: waiting };

  it.each([
    ['a wrong password', layla, layla.email, 'wrong', 'wrong-password'],
    ['an unknown email', layla, 'omar@example.com', 'right', 'no-account'],
    ["a wrong password nobody's email backs yet", unconfirmed, layla.email, 'wrong', 'no-account'],
  ])('refuses %s', async (_what, account, ...rest) => {
    const [email, password, refusal] = rest;
    const { execute, start, sendNewCode } = setUp(account);

    expect(await execute(email, password)).toBe(refusal);
    expect(start).not.toHaveBeenCalled();
    expect(sendNewCode.execute).not.toHaveBeenCalled();
  });

  it.each([
    ['sent', 'code-sent'],
    ['too-many-codes', 'too-many-codes'],
  ] as const)('asks for a code before the email is confirmed (%s)', async (sent, refusal) => {
    const { execute, start, sendNewCode } = setUp(unconfirmed, sent);

    expect(await execute(layla.email, 'right')).toBe(refusal);
    expect(sendNewCode.execute).toHaveBeenCalledWith(unconfirmed, expect.any(String));
    expect(start).not.toHaveBeenCalled();
  });
});
