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
