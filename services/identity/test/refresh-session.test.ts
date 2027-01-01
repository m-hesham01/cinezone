import { randomUUID } from 'node:crypto';
import { RefreshSession, type TokenSwapper } from '../src/application/refresh-session';
import { SignOut } from '../src/application/sign-out';
import { hashToken } from '../src/domain/one-time-token';
import type { User } from '../src/domain/user';

const layla: User = {
  id: randomUUID(),
  email: 'layla@example.com',
  passwordHash: 'hash',
  role: 'moviegoer',
  emailConfirmation: null,
  createdAt: new Date(),
};

function setUp(ownerId: string | null) {
  const swap = jest.fn<Promise<string | null>, Parameters<TokenSwapper['swap']>>(
    async () => ownerId,
  );
  const refreshSession = new RefreshSession(
    {
      users: { findById: async (id) => (id === layla.id ? layla : null) },
      accessTokens: { sign: async ({ id }) => `access token of ${id}` },
      sessions: { swap },
    },
    7,
  );
  const refresh = () =>
    refreshSession.execute({ refreshToken: 'presented', correlationId: randomUUID() });
  return { refresh, swap };
}

describe('RefreshSession', () => {
  it('hands out the token it saved the hash of', async () => {
    const { refresh, swap } = setUp(layla.id);
    const refreshed = await refresh();

    const [{ presentedHash, next }] = swap.mock.lastCall!;
    expect(presentedHash).toBe(hashToken('presented'));
    expect(next.tokenHash).toBe(hashToken(refreshed?.refreshToken ?? ''));
    expect(refreshed?.accessToken).toBe(`access token of ${layla.id}`);
  });

  it.each([
    ['the token is not valid', null],
    ['the account is gone', randomUUID()],
  ])('answers null when %s', async (_why, ownerId) => {
    expect(await setUp(ownerId).refresh()).toBeNull();
  });

  it('describes a reused token for the audit log, without personal data', async () => {
    const { refresh, swap } = setUp(layla.id);
    await refresh();

    const { topic, event } = swap.mock.lastCall![0].reuseEvent(layla.id);
    expect(topic).toBe('system.audit.v1');
    expect(event.data).toMatchObject({ kind: 'refresh-token-reused', actorId: layla.id });
    expect(JSON.stringify(event)).not.toContain(layla.email);
  });
});

it('SignOut ends the session of the token, looked up by its hash', async () => {
  const end = jest.fn(async () => {});
  await new SignOut({ end }).execute('token');

  expect(end).toHaveBeenCalledWith(hashToken('token'));
});
