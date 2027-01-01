import { AuditRecorded, createEvent, type OutgoingEvent } from '@cinezone/contracts';
import { hashToken } from '../domain/one-time-token';
import { createRefreshToken, type RefreshToken } from '../domain/refresh-token';
import type { User } from '../domain/user';
import type { AccessTokenSigner, SignedIn } from './start-session';

interface Swap {
  presentedHash: string;
  next: Pick<RefreshToken, 'tokenHash' | 'expiresAt'>;
  /** Saved when the token was used before. */
  reuseEvent: (userId: string) => OutgoingEvent;
}

export interface TokenSwapper {
  /**
   * Swaps an unused token for the next one in its session, and answers whose it is. A used token
   * means someone has a copy, and nobody can tell who, so it ends the whole session.
   */
  swap(swap: Swap): Promise<string | null>;
}

export interface UserFinder {
  findById(id: string): Promise<User | null>;
}

interface RefreshPorts {
  users: UserFinder;
  accessTokens: AccessTokenSigner;
  sessions: TokenSwapper;
}

interface Refresh {
  refreshToken: string;
  correlationId: string;
}

export class RefreshSession {
  constructor(
    private readonly ports: RefreshPorts,
    private readonly refreshTokenDays: number,
  ) {}

  /** Answers null for a used, expired or made-up token alike. */
  async execute({ refreshToken, correlationId }: Refresh): Promise<SignedIn | null> {
    const { users, accessTokens, sessions } = this.ports;
    const { token, saved } = createRefreshToken(this.refreshTokenDays);
    const userId = await sessions.swap({
      presentedHash: hashToken(refreshToken),
      next: saved,
      reuseEvent: (ownerId) => tokenReused(ownerId, correlationId),
    });
    // Read again each time, so a changed role counts from the next refresh on.
    const user = userId === null ? null : await users.findById(userId);
    if (!user) return null;

    const accessToken = await accessTokens.sign(user);
    return { accessToken, refreshToken: token };
  }
}

function tokenReused(userId: string, correlationId: string): OutgoingEvent {
  const summary = 'A used refresh token came back, so its session was ended';
  const data = { kind: 'refresh-token-reused', summary, actorId: userId };
  const event = createEvent(AuditRecorded, { producer: 'identity', correlationId, data });
  return { topic: AuditRecorded.topic, key: userId, event };
}
