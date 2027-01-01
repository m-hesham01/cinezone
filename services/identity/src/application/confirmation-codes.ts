import { AccountEmailRequested, createEvent, type OutgoingEvent } from '@cinezone/contracts';
import { createCode } from '../domain/confirmation-code';
import type { EmailedCode, User } from '../domain/user';

const MS_PER_MINUTE = 60_000;

export interface PasswordHasher {
  hash(password: string): Promise<string>;
}

export interface CodeLimiter {
  /** Counts one more code for this email. False once it has had all it may have this hour. */
  take(email: string, now: Date): Promise<boolean>;
}

interface CodeSettings {
  validMinutes: number;
  attempts: number;
}

interface IssuedCode {
  code: string;
  saved: EmailedCode;
}

/** The only place that makes codes, so nothing gets around the limit. */
export class ConfirmationCodes {
  constructor(
    private readonly limiter: CodeLimiter,
    private readonly hasher: PasswordHasher,
    private readonly settings: CodeSettings,
  ) {}

  /** Null when this email has had too many. */
  async issue(email: string): Promise<IssuedCode | null> {
    const now = new Date();
    const isAllowed = await this.limiter.take(email, now);
    if (!isAllowed) return null;

    const code = createCode();
    const saved = {
      // There are only a million codes, so a fast hash would be undone in a moment.
      codeHash: await this.hasher.hash(code),
      attemptsLeft: this.settings.attempts,
      expiresAt: new Date(now.getTime() + this.settings.validMinutes * MS_PER_MINUTE),
    };
    return { code, saved };
  }
}

type Owner = Pick<User, 'id' | 'email'>;

interface CodeEmail {
  kind: 'confirm-email' | 'reset-password';
  code: string;
  correlationId: string;
}

export function codeEmail({ id, email }: Owner, { kind, code, correlationId }: CodeEmail) {
  const data = { kind, userId: id, to: email, code };
  const event = createEvent(AccountEmailRequested, { producer: 'identity', correlationId, data });
  const outgoing: OutgoingEvent = { topic: AccountEmailRequested.topic, key: id, event };
  return outgoing;
}
