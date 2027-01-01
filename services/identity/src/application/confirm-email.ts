import { normalizeEmail } from '../domain/user';
import type { SendNewCode, Unconfirmed } from './send-new-code';
import type { PasswordVerifier } from './sign-in';
import type { SignedIn, StartSession } from './start-session';

export interface ConfirmationStore {
  /** Uses up one attempt, and answers the account if it has a code that still works. */
  takeAttempt(email: string, now: Date): Promise<Unconfirmed | null>;
  /** False if the code was used or replaced in the meantime. */
  confirmEmail(userId: string, codeHash: string): Promise<boolean>;
}

interface Confirmation {
  email: string;
  code: string;
  password: string;
  keepSignedIn: boolean;
  correlationId: string;
}

export type Refusal = 'code-not-valid' | 'new-code-sent' | 'too-many-codes' | 'sign-up-replaced';

interface ConfirmPorts {
  users: ConfirmationStore;
  passwords: PasswordVerifier;
  sendNewCode: SendNewCode;
  startSession: StartSession;
}

export class ConfirmEmail {
  constructor(private readonly ports: ConfirmPorts) {}

  /** The code proves whose inbox it is, and the password that they are the one who signed up. */
  async execute(input: Confirmation): Promise<SignedIn | Refusal> {
    const { users, passwords, sendNewCode, startSession } = this.ports;
    // Counted before the code is checked, so trying many at once gains nothing.
    const user = await users.takeAttempt(normalizeEmail(input.email), new Date());
    if (!user) return 'code-not-valid';

    const { codeHash, attemptsLeft } = user.emailConfirmation;
    const isRightCode = await passwords.verify(input.code, codeHash);
    if (!isRightCode) {
      if (attemptsLeft > 0) return 'code-not-valid';

      const sent = await sendNewCode.execute(user, input.correlationId);
      const refusal = sent === 'sent' ? 'new-code-sent' : sent;
      return refusal;
    }

    // Someone else signed up with this email since, and this code would confirm their password.
    const isRightPassword = await passwords.verify(input.password, user.passwordHash);
    if (!isRightPassword) return 'sign-up-replaced';

    const isConfirmed = await users.confirmEmail(user.id, codeHash);
    if (!isConfirmed) return 'code-not-valid';

    const { keepSignedIn: isRemembered, correlationId } = input;
    const signedIn = await startSession.execute({ user, isRemembered, correlationId });
    return signedIn;
  }
}
