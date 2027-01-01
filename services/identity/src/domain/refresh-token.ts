import { createToken, hashToken } from './one-time-token';

export const MS_PER_DAY = 86_400_000;

/** Keeps someone signed in. Each works once and is swapped for a new one in the same session. */
export interface RefreshToken {
  /** Only the hash is kept, so a leaked database lets nobody in. */
  tokenHash: string;
  /** Shared by every token that follows from one sign-in. */
  sessionId: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

/** A token to hand out, and the parts of it to save. */
export function createRefreshToken(lifetimeDays: number) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + lifetimeDays * MS_PER_DAY);
  const saved = { tokenHash: hashToken(token), expiresAt };
  return { token, saved };
}
