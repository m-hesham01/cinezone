import type { Response } from 'express';
import { z } from 'zod';
import type { SignedIn } from '../application/start-session';
import { setRefreshCookie } from './refresh-cookie';

export const refreshTokenIn = z.enum(['cookie', 'body']).meta({
  description: 'Browsers use a cookie that scripts can’t read. Phones keep it in secure storage.',
});

export const keepSignedIn = z.boolean().default(true).meta({
  description: 'If not, the session ends after a day without use, or when the browser is closed.',
});

export const tokens = z.object({
  accessToken: z.string(),
  expiresInSeconds: z.int(),
  refreshToken: z.string().optional(),
});

export interface TokenLifetimes {
  accessTokenSeconds: number;
  /** Browsers allow about 400 days at most. Each visit starts them again. */
  cookieDays: number;
}

/** Answers with both tokens, and keeps the refresh token out of the body for browsers. */
export function sendTokens(
  res: Response,
  { accessToken, refreshToken, isRemembered }: SignedIn,
  place: z.infer<typeof refreshTokenIn>,
  { accessTokenSeconds, cookieDays }: TokenLifetimes,
): void {
  const answer = { accessToken, expiresInSeconds: accessTokenSeconds };
  res.set('Cache-Control', 'no-store');
  if (place === 'body') {
    res.json({ ...answer, refreshToken });
    return;
  }
  setRefreshCookie(res, refreshToken, isRemembered ? cookieDays : undefined);
  res.json(answer);
}
