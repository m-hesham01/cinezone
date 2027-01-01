import type { OutgoingEvent } from '@cinezone/contracts';
import { normalizeEmail, type EmailConfirmation, type User } from '../domain/user';
import { codeEmail, type ConfirmationCodes } from './confirmation-codes';
import type { PasswordVerifier } from './sign-in';
import type { SignedIn, StartSession } from './start-session';

/** An account whose email still has to be confirmed. */
type Unconfirmed = User & { emailConfirmation: EmailConfirmation };

export interface ConfirmationStore {
  /** Uses up one attempt, and answers the account if it has a code that still works. */
  takeAttempt(email: string, now: Date): Promise<Unconfirmed | null>;
  /** False if the code was used or replaced in the meantime. */
  confirmEmail(userId: string, codeHash: string): Promise<boolean>;
  /** Puts a new code in the place of this one, together with the event that emails it. */
  replaceCode(user: Unconfirmed, next: EmailConfirmation, event: OutgoingEvent): Promise<void>;
}

interface Confirmation {
  email: string;
  code: string;
  password: string;
  correlationId: string;
}

export type Refusal = 'code-not-valid' | 'new-code-sent' | 'too-many-codes' | 'sign-up-replaced';

interface ConfirmPorts {
  users: ConfirmationStore;
  passwords: PasswordVerifier;
  codes: ConfirmationCodes;
  startSession: StartSession;
}

export class ConfirmEmail {
  constructor(private readonly ports: ConfirmPorts) {}

  /** The code proves whose inbox it is, and the password that they are the one who signed up. */
  async execute(input: Confirmation): Promise<SignedIn | Refusal> {
    const { users, passwords, startSession } = this.ports;
    // Counted before the code is checked, so trying many at once gains nothing.
    const user = await users.takeAttempt(normalizeEmail(input.email), new Date());
    if (!user) return 'code-not-valid';

    const { codeHash, attemptsLeft } = user.emailConfirmation;
    const isRightCode = await passwords.verify(input.code, codeHash);
    if (!isRightCode) {
      const isLastAttempt = attemptsLeft === 0;
      const refusal = isLastAttempt ? await this.sendNewCode(user, input) : 'code-not-valid';
      return refusal;
    }

    // Someone else signed up with this email since, and this code would confirm their password.
    const isRightPassword = await passwords.verify(input.password, user.passwordHash);
    if (!isRightPassword) return 'sign-up-replaced';

    const isConfirmed = await users.confirmEmail(user.id, codeHash);
    if (!isConfirmed) return 'code-not-valid';

    const signedIn = await startSession.execute(user, input.correlationId);
    return signedIn;
  }

  private async sendNewCode(user: Unconfirmed, { correlationId }: Confirmation): Promise<Refusal> {
    const issued = await this.ports.codes.issue(user.email);
    if (!issued) return 'too-many-codes';

    const { code, confirmation } = issued;
    const event = codeEmail(user, code, correlationId);
    await this.ports.users.replaceCode(user, confirmation, event);
    return 'new-code-sent';
  }
}
