import { normalizeEmail, type User } from '../domain/user';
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
  startSession: StartSession;
}

interface Credentials {
  email: string;
  password: string;
  correlationId: string;
}

export class SignIn {
  constructor(
    private readonly ports: SignInPorts,
    /** The hash of a password nobody has, checked when an email has no account. */
    private readonly decoyHash: string,
  ) {}

  /** Answers null for a wrong password, an unknown email and an unconfirmed one alike. */
  async execute({ email, password, correlationId }: Credentials): Promise<SignedIn | null> {
    const user = await this.findOwner(email, password);
    if (!user) return null;

    const signedIn = await this.ports.startSession.execute(user, correlationId);
    return signedIn;
  }

  private async findOwner(email: string, password: string): Promise<User | null> {
    const { accounts, passwords } = this.ports;
    const user = await accounts.findByEmail(normalizeEmail(email));
    // Checked even without an account: skipping it would answer faster and give that away.
    const hash = user?.passwordHash ?? this.decoyHash;
    const isRight = await passwords.verify(password, hash);
    const isConfirmed = user?.emailConfirmation === null;
    const owner = isRight && isConfirmed ? user : null;
    return owner;
  }
}
