import { randomUUID } from 'node:crypto';
import {
  AccountEmailRequested,
  createEvent,
  UserRegistered,
  type OutgoingEvent,
} from '@cinezone/contracts';
import { normalizeEmail, type User } from '../domain/user';
import { codeEmail, type ConfirmationCodes, type PasswordHasher } from './confirmation-codes';

const PRODUCER = 'identity';

export interface UserStore {
  /**
   * Saves the account if its email is new, or replaces the password and code of one that was never
   * confirmed. A confirmed account stays as it is. The events for the outcome are saved with it.
   */
  saveRegistration(
    user: User,
    eventsFor: (account: User) => readonly OutgoingEvent[],
  ): Promise<void>;
}

interface Registration {
  email: string;
  password: string;
  correlationId: string;
}

export type RegistrationResult = 'accepted' | 'too-many-codes';

export class RegisterUser {
  constructor(
    private readonly users: UserStore,
    private readonly passwords: PasswordHasher,
    private readonly codes: ConfirmationCodes,
  ) {}

  async execute({ email, password, correlationId }: Registration): Promise<RegistrationResult> {
    const address = normalizeEmail(email);
    const issued = await this.codes.issue(address);
    if (!issued) return 'too-many-codes';

    const user: User = {
      id: randomUUID(),
      email: address,
      passwordHash: await this.passwords.hash(password),
      role: 'moviegoer',
      emailConfirmation: issued.confirmation,
      createdAt: new Date(),
    };
    await this.users.saveRegistration(user, (account) => {
      const isConfirmed = account.emailConfirmation === null;
      if (isConfirmed) return [signUpAttempt(account, correlationId)];

      const email = codeEmail(account, issued.code, correlationId);
      const isNew = account.id === user.id;
      const events = isNew ? [registered(account, correlationId), email] : [email];
      return events;
    });
    return 'accepted';
  }
}

function registered({ id, email, role }: User, correlationId: string): OutgoingEvent {
  const data = { userId: id, email, role };
  const event = createEvent(UserRegistered, { producer: PRODUCER, correlationId, data });
  return { topic: UserRegistered.topic, key: id, event };
}

function signUpAttempt({ id, email }: User, correlationId: string): OutgoingEvent {
  const data = { kind: 'sign-up-attempt', userId: id, to: email } as const;
  const event = createEvent(AccountEmailRequested, { producer: PRODUCER, correlationId, data });
  return { topic: AccountEmailRequested.topic, key: id, event };
}
