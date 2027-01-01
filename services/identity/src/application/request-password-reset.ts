import type { OutgoingEvent } from '@cinezone/contracts';
import { normalizeEmail, type EmailedCode } from '../domain/user';
import { codeEmail, type ConfirmationCodes } from './confirmation-codes';
import type { AccountFinder } from './sign-in';

export interface ResetCodeStore {
  /** Replaces any earlier code, together with the event that emails this one. */
  saveResetCode(userId: string, next: EmailedCode, event: OutgoingEvent): Promise<void>;
}

interface ResetRequest {
  email: string;
  correlationId: string;
}

export type ResetRequestResult = 'sent' | 'no-account' | 'too-many-codes';

export class RequestPasswordReset {
  constructor(
    private readonly accounts: AccountFinder,
    private readonly resets: ResetCodeStore,
    private readonly codes: ConfirmationCodes,
  ) {}

  async execute({ email, correlationId }: ResetRequest): Promise<ResetRequestResult> {
    const user = await this.accounts.findByEmail(normalizeEmail(email));
    // Until an email is confirmed, signing up again replaces its password (ADR 0010).
    if (!user || user.emailConfirmation) return 'no-account';

    const issued = await this.codes.issue(user.email);
    if (!issued) return 'too-many-codes';

    const { code, saved } = issued;
    const outgoing = codeEmail(user, { kind: 'reset-password', code, correlationId });
    await this.resets.saveResetCode(user.id, saved, outgoing);
    return 'sent';
  }
}
