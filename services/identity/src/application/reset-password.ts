import { AuditRecorded, createEvent, type OutgoingEvent } from '@cinezone/contracts';
import { normalizeEmail, type EmailedCode, type User } from '../domain/user';
import type { PasswordHasher } from './confirmation-codes';
import type { RequestPasswordReset } from './request-password-reset';
import type { PasswordVerifier } from './sign-in';
import type { SignedIn, StartSession } from './start-session';

interface PasswordChange {
  userId: string;
  /** The code that allows it. */
  codeHash: string;
  passwordHash: string;
  event: OutgoingEvent;
}

export interface PasswordResetStore {
  /** Uses up one attempt, and answers the account if it has a code that still works. */
  takeResetAttempt(email: string, now: Date): Promise<{ user: User; reset: EmailedCode } | null>;
  /**
   * Saves the password, uses up the code and ends every session, all or nothing. False if the code
   * was used or replaced in the meantime.
   */
  changePassword(change: PasswordChange): Promise<boolean>;
}

interface Reset {
  email: string;
  code: string;
  password: string;
  keepSignedIn: boolean;
  correlationId: string;
}

export type ResetRefusal = 'code-not-valid' | 'new-code-sent' | 'too-many-codes';

interface ResetPorts {
  resets: PasswordResetStore;
  passwords: PasswordHasher & PasswordVerifier;
  requestReset: RequestPasswordReset;
  startSession: StartSession;
}

export class ResetPassword {
  constructor(private readonly ports: ResetPorts) {}

  async execute(input: Reset): Promise<SignedIn | ResetRefusal> {
    const { resets, passwords, startSession } = this.ports;
    const { keepSignedIn: isRemembered, correlationId } = input;
    // Counted before the code is checked, so trying many at once gains nothing.
    const attempt = await resets.takeResetAttempt(normalizeEmail(input.email), new Date());
    if (!attempt) return 'code-not-valid';

    const { user, reset } = attempt;
    const isRightCode = await passwords.verify(input.code, reset.codeHash);
    if (!isRightCode) {
      const refusal = await this.refuse(user, reset.attemptsLeft, correlationId);
      return refusal;
    }

    const isChanged = await resets.changePassword({
      userId: user.id,
      codeHash: reset.codeHash,
      passwordHash: await passwords.hash(input.password),
      event: passwordReset(user.id, correlationId),
    });
    if (!isChanged) return 'code-not-valid';

    const signedIn = await startSession.execute({ user, isRemembered, correlationId });
    return signedIn;
  }

  private async refuse(
    { email }: User,
    attemptsLeft: number,
    correlationId: string,
  ): Promise<ResetRefusal> {
    if (attemptsLeft > 0) return 'code-not-valid';

    const sent = await this.ports.requestReset.execute({ email, correlationId });
    const refusal = sent === 'too-many-codes' ? sent : 'new-code-sent';
    return refusal;
  }
}

function passwordReset(userId: string, correlationId: string): OutgoingEvent {
  const summary = 'Reset their password, which ended every session';
  const data = { kind: 'password-reset', summary, actorId: userId };
  const event = createEvent(AuditRecorded, { producer: 'identity', correlationId, data });
  return { topic: AuditRecorded.topic, key: userId, event };
}
