import type { OutgoingEvent } from '@cinezone/contracts';
import type { EmailConfirmation, User } from '../domain/user';
import { codeEmail, type ConfirmationCodes } from './confirmation-codes';

/** An account whose email still has to be confirmed. */
export type Unconfirmed = User & { emailConfirmation: EmailConfirmation };

export interface CodeStore {
  /** Puts a new code in the place of this one, together with the event that emails it. */
  replaceCode(user: Unconfirmed, next: EmailConfirmation, event: OutgoingEvent): Promise<void>;
}

export class SendNewCode {
  constructor(
    private readonly users: CodeStore,
    private readonly codes: ConfirmationCodes,
  ) {}

  async execute(user: Unconfirmed, correlationId: string): Promise<'sent' | 'too-many-codes'> {
    const issued = await this.codes.issue(user.email);
    if (!issued) return 'too-many-codes';

    const { code, confirmation } = issued;
    await this.users.replaceCode(user, confirmation, codeEmail(user, code, correlationId));
    return 'sent';
  }
}
