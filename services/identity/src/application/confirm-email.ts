import { hashToken } from '../domain/one-time-token';
import type { User } from '../domain/user';
import type { PasswordVerifier } from './sign-in';
import type { SignedIn, StartSession } from './start-session';

export interface ConfirmationStore {
  /** Whose link this is, if it still works. */
  findByConfirmation(tokenHash: string, now: Date): Promise<User | null>;
  /** Uses up the link with this hash, in one step, so it can't work twice. */
  confirmEmail(tokenHash: string, now: Date): Promise<boolean>;
}

interface Confirmation {
  token: string;
  password: string;
  correlationId: string;
}

export type ConfirmationResult = SignedIn | 'link-not-valid' | 'wrong-password';

export class ConfirmEmail {
  constructor(
    private readonly users: ConfirmationStore,
    private readonly passwords: PasswordVerifier,
    private readonly startSession: StartSession,
  ) {}

  /**
   * The link proves whose inbox it is, and the password proves who signed up. Without the second,
   * a stranger who signed up with someone's address could have them confirm it. A wrong password
   * doesn't use up the link, so a typo can be corrected.
   */
  async execute({ token, password, correlationId }: Confirmation): Promise<ConfirmationResult> {
    const now = new Date();
    const tokenHash = hashToken(token);
    const user = await this.users.findByConfirmation(tokenHash, now);
    if (!user) return 'link-not-valid';

    const isRight = await this.passwords.verify(password, user.passwordHash);
    if (!isRight) return 'wrong-password';

    // False if the link was used, or replaced by a new sign-up, while the password was checked.
    const isConfirmed = await this.users.confirmEmail(tokenHash, now);
    if (!isConfirmed) return 'link-not-valid';

    const signedIn = await this.startSession.execute(user, correlationId);
    return signedIn;
  }
}
