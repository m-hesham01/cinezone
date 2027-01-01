import { hashToken } from '../domain/one-time-token';

export interface ConfirmationStore {
  /** Uses up the link with this hash, in one step, so it can't work twice. */
  confirmEmail(tokenHash: string, now: Date): Promise<boolean>;
}

export class ConfirmEmail {
  constructor(private readonly users: ConfirmationStore) {}

  /** Answers false for a used, expired or made-up link alike. */
  async execute(token: string): Promise<boolean> {
    const isConfirmed = await this.users.confirmEmail(hashToken(token), new Date());
    return isConfirmed;
  }
}
