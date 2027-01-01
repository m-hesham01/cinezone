import { randomUUID } from 'node:crypto';
import { AuditRecorded, createEvent, type OutgoingEvent } from '@cinezone/contracts';
import { createRefreshToken, type RefreshToken } from '../domain/refresh-token';
import { normalizeEmail, type User } from '../domain/user';

export interface AccountFinder {
  findByEmail(email: string): Promise<User | null>;
}

export interface PasswordVerifier {
  verify(password: string, hash: string): Promise<boolean>;
}

/** Makes the short-lived pass that the app shows with every request. */
export interface AccessTokenSigner {
  sign(user: User): Promise<string>;
}

export interface SessionStore {
  /** Saves the first token of a new session, together with the event. */
  start(token: RefreshToken, event: OutgoingEvent): Promise<void>;
}

interface SignInPorts {
  accounts: AccountFinder;
  passwords: PasswordVerifier;
  accessTokens: AccessTokenSigner;
  sessions: SessionStore;
}

interface SignInSettings {
  refreshTokenDays: number;
  /** The hash of a password nobody has, checked when an email has no account. */
  decoyHash: string;
}

interface Credentials {
  email: string;
  password: string;
  correlationId: string;
}

export interface SignedIn {
  accessToken: string;
  refreshToken: string;
}

export class SignIn {
  constructor(
    private readonly ports: SignInPorts,
    private readonly settings: SignInSettings,
  ) {}

  /** Answers null for a wrong password, an unknown email and an unconfirmed one alike. */
  async execute({ email, password, correlationId }: Credentials): Promise<SignedIn | null> {
    const user = await this.findOwner(email, password);
    if (!user) return null;

    const refreshToken = await this.startSession(user.id, correlationId);
    const accessToken = await this.ports.accessTokens.sign(user);
    return { accessToken, refreshToken };
  }

  private async findOwner(email: string, password: string): Promise<User | null> {
    const { accounts, passwords } = this.ports;
    const user = await accounts.findByEmail(normalizeEmail(email));
    // Checked even without an account: skipping it would answer faster and give that away.
    const hash = user?.passwordHash ?? this.settings.decoyHash;
    const isRight = await passwords.verify(password, hash);
    const isConfirmed = user?.emailConfirmation === null;
    const owner = isRight && isConfirmed ? user : null;
    return owner;
  }

  private async startSession(userId: string, correlationId: string): Promise<string> {
    const { token, saved } = createRefreshToken(this.settings.refreshTokenDays);
    const firstToken = { ...saved, sessionId: randomUUID(), userId, usedAt: null };
    const data = { kind: 'sign-in', summary: 'Signed in', actorId: userId };
    const event = createEvent(AuditRecorded, { producer: 'identity', correlationId, data });
    await this.ports.sessions.start(firstToken, { topic: AuditRecorded.topic, key: userId, event });
    return token;
  }
}
