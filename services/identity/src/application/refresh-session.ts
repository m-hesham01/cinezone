import { AuditRecorded, createEvent, type OutgoingEvent } from '@cinezone/contracts';
import { hashToken } from '../domain/one-time-token';
import {
  createRefreshToken,
  daysFromNow,
  findExpiry,
  type RefreshToken,
  type SessionRules,
} from '../domain/refresh-token';
import type { User } from '../domain/user';
import type { AccessTokenSigner, SignedIn } from './start-session';

interface Swap {
  presentedHash: string;
  nextHash: string;
  /** When the next token expires, which depends on its session. */
  findExpiry: (isRemembered: boolean) => Date | null;
  /** Until when the presented token is kept, now that it is used. */
  keepUsedUntil: Date;
  /** Saved when the token was used before. */
  reuseEvent: (userId: string) => OutgoingEvent;
}

export type SwappedSession = Pick<RefreshToken, 'userId' | 'isRemembered'>;

export interface TokenSwapper {
  /**
   * Swaps an unused token for the next one in its session, and answers which session it is. A used token
   * means someone has a copy, and nobody can tell who, so it ends the whole session.
   */
  swap(swap: Swap): Promise<SwappedSession | null>;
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
    private readonly rules: SessionRules,
  ) {}

  /** Answers null for a used, expired or made-up token alike. */
  async execute({ refreshToken, correlationId }: Refresh): Promise<SignedIn | null> {
    const { users, accessTokens, sessions } = this.ports;
    const { token, tokenHash } = createRefreshToken();
    const session = await sessions.swap({
      presentedHash: hashToken(refreshToken),
      nextHash: tokenHash,
      findExpiry: (isRemembered) => findExpiry(isRemembered, this.rules),
      keepUsedUntil: daysFromNow(this.rules.usedTokensKeptDays),
      reuseEvent: (ownerId) => tokenReused(ownerId, correlationId),
    });
    if (!session) return null;

    // Read again each time, so a changed role counts from the next refresh on.
    const user = await users.findById(session.userId);
    if (!user) return null;

    const accessToken = await accessTokens.sign(user);
    return { accessToken, refreshToken: token, isRemembered: session.isRemembered };
  }
}

function tokenReused(userId: string, correlationId: string): OutgoingEvent {
  const summary = 'A used refresh token came back, so its session was ended';
  const data = { kind: 'refresh-token-reused', summary, actorId: userId };
  const event = createEvent(AuditRecorded, { producer: 'identity', correlationId, data });
  return { topic: AuditRecorded.topic, key: userId, event };
}
