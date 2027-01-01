import { randomUUID } from 'node:crypto';
import {
  AccountEmailRequested,
  createEvent,
  UserRegistered,
  type OutgoingEvent,
} from '@cinezone/contracts';
import { createToken, hashToken } from '../domain/one-time-token';
import { normalizeEmail, type User } from '../domain/user';

const PRODUCER = 'identity';
const MS_PER_HOUR = 3_600_000;

export interface PasswordHasher {
  hash(password: string): Promise<string>;
}

export interface UserStore {
  /**
   * Saves the user unless the email is taken, together with the events for whichever account now has
   * it. Both outcomes must take the same steps, so their timing doesn't tell them apart.
   */
  addUnlessTaken(user: User, eventsFor: (account: User) => readonly OutgoingEvent[]): Promise<void>;
}

interface Registration {
  email: string;
  password: string;
  correlationId: string;
}

interface RegistrationSettings {
  appUrl: string;
  confirmationHours: number;
}

export class RegisterUser {
  constructor(
    private readonly users: UserStore,
    private readonly passwords: PasswordHasher,
    private readonly settings: RegistrationSettings,
  ) {}

  /** Says nothing about whether the email was taken, so the caller can't either. */
  async execute({ email, password, correlationId }: Registration): Promise<void> {
    const { appUrl, confirmationHours } = this.settings;
    const token = createToken();
    const now = new Date();
    const user: User = {
      id: randomUUID(),
      email: normalizeEmail(email),
      // Hashed even when the email is taken: skipping it would answer faster and give that away.
      passwordHash: await this.passwords.hash(password),
      role: 'moviegoer',
      emailConfirmation: {
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + confirmationHours * MS_PER_HOUR),
      },
      createdAt: now,
    };

    // After the #, the token stays in the browser and out of every server's logs.
    const link = `${appUrl}/confirm-email#${token}`;
    await this.users.addUnlessTaken(user, (account) => {
      const isNew = account.id === user.id;
      const events = isNew
        ? [registered(user, correlationId), confirmEmail(user, link, correlationId)]
        : [signUpAttempt(account, correlationId)];
      return events;
    });
  }
}

function registered({ id, email, role }: User, correlationId: string): OutgoingEvent {
  const data = { userId: id, email, role };
  const event = createEvent(UserRegistered, { producer: PRODUCER, correlationId, data });
  return { topic: UserRegistered.topic, key: id, event };
}

function confirmEmail({ id, email }: User, link: string, correlationId: string): OutgoingEvent {
  const data = { kind: 'confirm-email', userId: id, to: email, link } as const;
  const event = createEvent(AccountEmailRequested, { producer: PRODUCER, correlationId, data });
  return { topic: AccountEmailRequested.topic, key: id, event };
}

function signUpAttempt({ id, email }: User, correlationId: string): OutgoingEvent {
  const data = { kind: 'sign-up-attempt', userId: id, to: email } as const;
  const event = createEvent(AccountEmailRequested, { producer: PRODUCER, correlationId, data });
  return { topic: AccountEmailRequested.topic, key: id, event };
}
