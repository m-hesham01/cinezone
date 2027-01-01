import { normalizeEmail, type User } from '../domain/user';
import type { SendNewCode } from './send-new-code';
import type { SignedIn, StartSession } from './start-session';

export interface AccountFinder {
  findByEmail(email: string): Promise<User | null>;
}

export interface PasswordVerifier {
  verify(password: string, hash: string): Promise<boolean>;
}

interface SignInPorts {
  accounts: AccountFinder;
  passwords: PasswordVerifier;
  sendNewCode: SendNewCode;
  startSession: StartSession;
}

interface Credentials {
  email: string;
  password: string;
  keepSignedIn: boolean;
  correlationId: string;
}

export type SignInRefusal = 'no-account' | 'wrong-password' | 'code-sent' | 'too-many-codes';

export class SignIn {
  constructor(private readonly ports: SignInPorts) {}

  /** Says what is wrong, so the app can take people where they need to go (ADR 0010). */
  async execute(input: Credentials): Promise<SignedIn | SignInRefusal> {
    const { accounts, passwords, sendNewCode, startSession } = this.ports;
    const user = await accounts.findByEmail(normalizeEmail(input.email));
    if (!user) return 'no-account';

    const { emailConfirmation } = user;
    const isRight = await passwords.verify(input.password, user.passwordHash);
    if (!isRight) {
      // Until an email is confirmed, its password may be a stranger's. Signing up replaces it.
      const refusal = emailConfirmation ? 'no-account' : 'wrong-password';
      return refusal;
    }
    if (emailConfirmation) {
      const sent = await sendNewCode.execute({ ...user, emailConfirmation }, input.correlationId);
      const refusal = sent === 'sent' ? 'code-sent' : sent;
      return refusal;
    }

    const { keepSignedIn: isRemembered, correlationId } = input;
    const signedIn = await startSession.execute({ user, isRemembered, correlationId });
    return signedIn;
  }
}
