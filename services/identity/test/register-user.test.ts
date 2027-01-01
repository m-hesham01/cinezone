import { randomUUID } from 'node:crypto';
import type { OutgoingEvent } from '@cinezone/contracts';
import { ConfirmationCodes } from '../src/application/confirmation-codes';
import { RegisterUser, type UserStore } from '../src/application/register-user';
import type { User } from '../src/domain/user';

class FakeUserStore implements UserStore {
  readonly accounts = new Map<string, User>();
  events: readonly OutgoingEvent[] = [];

  async findByEmail(email: string) {
    return this.accounts.get(email) ?? null;
  }

  async saveRegistration(user: User, eventsFor: (account: User) => readonly OutgoingEvent[]) {
    const account = { ...user, id: this.accounts.get(user.email)?.id ?? user.id };
    this.accounts.set(user.email, account);
    this.events = eventsFor(account);
    return account;
  }
}

function setUp(isAllowed = true) {
  const users = new FakeUserStore();
  const passwords = { hash: jest.fn(async (password: string) => `hash of ${password}`) };
  const limits = { validMinutes: 10, attempts: 5 };
  const codes = new ConfirmationCodes({ take: async () => isAllowed }, passwords, limits);
  const registerUser = new RegisterUser(users, passwords, codes);
  const register = (email: string) =>
    registerUser.execute({ email, password: 'a-long-password', correlationId: randomUUID() });
  const sentData = () => users.events.map(({ event }) => event.data);
  return { users, register, sentData };
}

describe('RegisterUser', () => {
  it('saves a moviegoer whose email still has to be confirmed', async () => {
    const { users, register } = setUp();
    await register('Layla@Example.com');

    const user = users.accounts.get('layla@example.com');
    expect(user).toMatchObject({ role: 'moviegoer', passwordHash: 'hash of a-long-password' });
    expect(user?.emailConfirmation?.attemptsLeft).toBe(5);
    const validForMs = user!.emailConfirmation!.expiresAt.getTime() - Date.now();
    expect(validForMs / 60_000).toBeCloseTo(10, 1);
  });

  it('emails a 6-digit code, and keeps only its hash', async () => {
    const { users, register, sentData } = setUp();
    await register('layla@example.com');

    const user = users.accounts.get('layla@example.com')!;
    const [registered, email] = sentData();
    expect(registered).toEqual({ userId: user.id, email: user.email, role: 'moviegoer' });
    expect(email).toMatchObject({ kind: 'confirm-email', userId: user.id, to: user.email });
    const { code } = email as { code: string };
    expect(code).toMatch(/^\d{6}$/);
    expect(user.emailConfirmation?.codeHash).toBe(`hash of ${code}`);
  });

  it('sends a new code, and no second registration, while the email is unconfirmed', async () => {
    const { users, register, sentData } = setUp();
    await register('layla@example.com');
    const first = users.accounts.get('layla@example.com')!;
    await register('layla@example.com');
    const second = users.accounts.get('layla@example.com')!;

    expect(second.id).toBe(first.id);
    expect(second.emailConfirmation).not.toBe(first.emailConfirmation);
    expect(sentData()).toMatchObject([{ kind: 'confirm-email', userId: first.id }]);
  });

  it('saves nothing once the email has had too many codes', async () => {
    const { users, register } = setUp(false);

    expect(await register('layla@example.com')).toBe('too-many-codes');
    expect(users.accounts.size).toBe(0);
  });

  it('says so, changes nothing and sends nothing when the email has an account', async () => {
    const { users, register, sentData } = setUp();
    await register('layla@example.com');
    const owner = { ...users.accounts.get('layla@example.com')!, emailConfirmation: null };
    users.accounts.set(owner.email, owner);
    users.events = [];

    expect(await register('LAYLA@example.com')).toBe('email-taken');
    expect(users.accounts.get('layla@example.com')).toEqual(owner);
    expect(sentData()).toEqual([]);
  });

  it('notices an owner who confirms the email at the same moment', async () => {
    const { users, register } = setUp();
    users.saveRegistration = async (user) => ({ ...user, emailConfirmation: null });

    expect(await register('layla@example.com')).toBe('email-taken');
  });
});
