import { createToken, hashToken } from './one-time-token';

export const MS_PER_DAY = 86_400_000;

/** Keeps someone signed in. Each works once and is swapped for a new one in the same session. */
export interface RefreshToken {
  /** Only the hash is kept, so a leaked database lets nobody in. */
  tokenHash: string;
  /** Shared by every token that follows from one sign-in. */
  sessionId: string;
  userId: string;
  /** Whether "Keep me signed in" was ticked. The same for the whole session. */
  isRemembered: boolean;
  /** Null for a token that works until it is used or its session ends. */
  expiresAt: Date | null;
  usedAt: Date | null;
}

export interface SessionRules {
  /** How long a session that isn't remembered lasts without being used. */
  forgottenAfterDays: number;
  /** How long used tokens are kept, so that a stolen one is noticed. */
  usedTokensKeptDays: number;
}

/** A token to hand out, and the hash of it to save. */
export function createRefreshToken() {
  const token = createToken();
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function daysFromNow(days: number): Date {
  const date = new Date(Date.now() + days * MS_PER_DAY);
  return date;
}

/** Remembered sessions last until their owner signs out (ADR 0010). */
export function findExpiry(isRemembered: boolean, { forgottenAfterDays }: SessionRules) {
  const expiry = isRemembered ? null : daysFromNow(forgottenAfterDays);
  return expiry;
}
