import { randomUUID } from 'node:crypto';
import type { OutgoingEvent } from '@cinezone/contracts';
import { SignIn } from '../src/application/sign-in';
import { StartSession } from '../src/application/start-session';
import { hashToken } from '../src/domain/one-time-token';
import type { RefreshToken } from '../src/domain/refresh-token';
import type { User } from '../src/domain/user';

const DECOY = 'hash of nothing';
const layla: User = {
  id: randomUUID(),
  email: 'layla@example.com',
  passwordHash: 'hash of right',
  role: 'moviegoer',
  emailConfirmation: null,
  createdAt: new Date(),
};

function setUp(account: User = layla) {
  const verify = jest.fn(async (password: string, hash: string) => hash === `hash of ${password}`);
  const start = jest.fn<Promise<void>, [RefreshToken, OutgoingEvent]>(async () => {});
  const signIn = new SignIn(
    {
      accounts: { findByEmail: async (email) => (email === account.email ? account : null) },
      passwords: { verify },
      startSession: new StartSession(
        { sign: async ({ id }) => `access token of ${id}` },
        { start },
        7,
      ),
    },
    DECOY,
  );
  const execute = (email: string, password: string) =>
    signIn.execute({ email, password, correlationId: randomUUID() });
  return { execute, verify, start };
}

describe('SignIn', () => {
  it('starts a session, keeps only the hash of its token, and records it', async () => {
    const { execute, start } = setUp();
    const signedIn = await execute(' Layla@Example.com', 'right');

    const [token, outgoing] = start.mock.lastCall ?? [];
    expect(signedIn?.accessToken).toBe(`access token of ${layla.id}`);
    expect(token).toMatchObject({ userId: layla.id, usedAt: null });
    expect(token?.tokenHash).toBe(hashToken(signedIn?.refreshToken ?? ''));
    expect(outgoing).toMatchObject({
      topic: 'system.audit.v1',
      event: { data: { kind: 'sign-in', actorId: layla.id } },
    });
    expect(JSON.stringify(outgoing)).not.toContain(layla.email);
  });

  const waiting = { codeHash: 'hash', attemptsLeft: 5, expiresAt: new Date() };
  it.each([
    ['a wrong password', layla, layla.email, 'wrong', layla.passwordHash],
    ['an unknown email', layla, 'omar@example.com', 'right', DECOY],
    [
      'an unconfirmed email',
      { ...layla, emailConfirmation: waiting },
      layla.email,
      'right',
      layla.passwordHash,
    ],
  ])('refuses %s, after checking a password all the same', async (_what, account, ...rest) => {
    const [email, password, checkedHash] = rest;
    const { execute, verify, start } = setUp(account);

    expect(await execute(email, password)).toBeNull();
    expect(verify).toHaveBeenCalledWith(password, checkedHash);
    expect(start).not.toHaveBeenCalled();
  });
});
