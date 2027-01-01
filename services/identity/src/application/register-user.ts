import { randomUUID } from 'node:crypto';
import { createEvent, UserRegistered, type OutgoingEvent } from '@cinezone/contracts';
import { normalizeEmail, type User } from '../domain/user';
import { codeEmail, type ConfirmationCodes, type PasswordHasher } from './confirmation-codes';
import type { AccountFinder } from './sign-in';

export interface UserStore extends AccountFinder {
  /**
   * Saves the account if its email is new, or replaces the password and code of one that was never
   * confirmed, together with its events. A confirmed account stays as it is, with no events.
   * Answers the account as it is now.
   */
  saveRegistration(
    user: User,
    eventsFor: (account: User) => readonly OutgoingEvent[],
  ): Promise<User>;
}

interface Registration {
  email: string;
  password: string;
  correlationId: string;
}

export type RegistrationResult = 'accepted' | 'email-taken' | 'too-many-codes';

export class RegisterUser {
  constructor(
    private readonly users: UserStore,
    private readonly passwords: PasswordHasher,
    private readonly codes: ConfirmationCodes,
  ) {}

  async execute({ email, password, correlationId }: Registration): Promise<RegistrationResult> {
    const address = normalizeEmail(email);
    const existing = await this.users.findByEmail(address);
    if (isConfirmed(existing)) return 'email-taken';

    const issued = await this.codes.issue(address);
    if (!issued) return 'too-many-codes';

    const user: User = {
      id: randomUUID(),
      email: address,
      passwordHash: await this.passwords.hash(password),
      role: 'moviegoer',
      emailConfirmation: issued.saved,
      createdAt: new Date(),
    };
    const saved = await this.users.saveRegistration(user, (account) => {
      const { code } = issued;
      const email = codeEmail(account, { kind: 'confirm-email', code, correlationId });
      const isNew = account.id === user.id;
      const events = isNew ? [registered(account, correlationId), email] : [email];
      return events;
    });
    // Its owner may have confirmed it since the first check.
    const result = isConfirmed(saved) ? 'email-taken' : 'accepted';
    return result;
  }
}

function isConfirmed(account: User | null): boolean {
  const result = account?.emailConfirmation === null;
  return result;
}

function registered({ id, email, role }: User, correlationId: string): OutgoingEvent {
  const data = { userId: id, email, role };
  const event = createEvent(UserRegistered, { producer: 'identity', correlationId, data });
  return { topic: UserRegistered.topic, key: id, event };
}
