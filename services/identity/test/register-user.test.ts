import { randomUUID } from 'node:crypto';
import type { OutgoingEvent } from '@cinezone/contracts';
import { RegisterUser, type UserStore } from '../src/application/register-user';
import { hashToken } from '../src/domain/one-time-token';
import type { User } from '../src/domain/user';

class FakeUserStore implements UserStore {
  readonly accounts = new Map<string, User>();
  events: readonly OutgoingEvent[] = [];

  async saveRegistration(user: User, eventsFor: (account: User) => readonly OutgoingEvent[]) {
    const existing = this.accounts.get(user.email);
    const { passwordHash, emailConfirmation } =
      existing?.emailConfirmation === null ? existing : user;
    const account = { ...(existing ?? user), passwordHash, emailConfirmation };
    this.accounts.set(user.email, account);
    this.events = eventsFor(account);
  }
}

function setUp() {
  const users = new FakeUserStore();
  const passwords = { hash: jest.fn(async (password: string) => `hash of ${password}`) };
  const settings = { appUrl: 'https://cinezone.test', confirmationHours: 24 };
  const registerUser = new RegisterUser(users, passwords, settings);
  const register = (email: string) =>
    registerUser.execute({ email, password: 'a-long-password', correlationId: randomUUID() });
  const sentData = () => users.events.map(({ event }) => event.data);
  return { users, passwords, register, sentData };
}

describe('RegisterUser', () => {
  it('saves a moviegoer whose email still has to be confirmed', async () => {
    const { users, register } = setUp();
    await register('Layla@Example.com');

    const user = users.accounts.get('layla@example.com');
    expect(user).toMatchObject({ role: 'moviegoer', passwordHash: 'hash of a-long-password' });
    const validForMs = user!.emailConfirmation!.expiresAt.getTime() - user!.createdAt.getTime();
    expect(validForMs).toBe(24 * 60 * 60 * 1000);
  });

  it('asks for a confirmation email, and keeps only the hash of its token', async () => {
    const { users, register, sentData } = setUp();
    await register('layla@example.com');

    const user = users.accounts.get('layla@example.com')!;
    const [registered, email] = sentData();
    expect(registered).toEqual({ userId: user.id, email: user.email, role: 'moviegoer' });
    expect(email).toMatchObject({ kind: 'confirm-email', userId: user.id, to: user.email });
    const token = new URL((email as { link: string }).link).hash.slice(1);
    expect(hashToken(token)).toBe(user.emailConfirmation?.tokenHash);
  });

  it('sends a new link, and no second registration, while the email is unconfirmed', async () => {
    const { users, register, sentData } = setUp();
    await register('layla@example.com');
    const first = users.accounts.get('layla@example.com')!;
    await register('layla@example.com');
    const second = users.accounts.get('layla@example.com')!;

    expect(second.id).toBe(first.id);
    expect(second.emailConfirmation?.tokenHash).not.toBe(first.emailConfirmation?.tokenHash);
    expect(sentData()).toMatchObject([{ kind: 'confirm-email', userId: first.id }]);
  });

  it('only tells the owner when the email is confirmed, and still hashes the password', async () => {
    const { users, passwords, register, sentData } = setUp();
    await register('layla@example.com');
    const owner = { ...users.accounts.get('layla@example.com')!, emailConfirmation: null };
    users.accounts.set(owner.email, owner);
    await register('LAYLA@example.com');

    expect(users.accounts.get('layla@example.com')).toEqual(owner);
    expect(sentData()).toEqual([{ kind: 'sign-up-attempt', userId: owner.id, to: owner.email }]);
    expect(passwords.hash).toHaveBeenCalledTimes(2);
  });
});
