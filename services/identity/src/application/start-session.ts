import { randomUUID } from 'node:crypto';
import { AuditRecorded, createEvent, type OutgoingEvent } from '@cinezone/contracts';
import { createRefreshToken, type RefreshToken } from '../domain/refresh-token';
import type { User } from '../domain/user';

/** Makes the short-lived pass that the app shows with every request. */
export interface AccessTokenSigner {
  sign(user: User): Promise<string>;
}

export interface SessionStore {
  /** Saves the first token of a new session, together with the event. */
  start(token: RefreshToken, event: OutgoingEvent): Promise<void>;
}

export interface SignedIn {
  accessToken: string;
  refreshToken: string;
}

/** The last step of everything that signs someone in. Call it only once their password is checked. */
export class StartSession {
  constructor(
    private readonly accessTokens: AccessTokenSigner,
    private readonly sessions: SessionStore,
    private readonly refreshTokenDays: number,
  ) {}

  async execute(user: User, correlationId: string): Promise<SignedIn> {
    const { token, saved } = createRefreshToken(this.refreshTokenDays);
    const firstToken = { ...saved, sessionId: randomUUID(), userId: user.id, usedAt: null };
    const data = { kind: 'sign-in', summary: 'Signed in', actorId: user.id };
    const event = createEvent(AuditRecorded, { producer: 'identity', correlationId, data });
    await this.sessions.start(firstToken, { topic: AuditRecorded.topic, key: user.id, event });
    const accessToken = await this.accessTokens.sign(user);
    return { accessToken, refreshToken: token };
  }
}
