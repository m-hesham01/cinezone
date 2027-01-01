import type { CookieOptions, Response } from 'express';
import { MS_PER_DAY } from '../domain/refresh-token';

const NAME = 'refresh_token';
const IN_HEADER = new RegExp(`(?:^|; )${NAME}=([^;]+)`);

const SETTINGS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  // Browsers only send the cookie to these addresses, as the gateway names them.
  path: '/api/v1/auth',
};

/** Without a number of days, the browser forgets the cookie when it is closed. */
export function setRefreshCookie(res: Response, refreshToken: string, days?: number): void {
  const settings = days === undefined ? SETTINGS : { ...SETTINGS, maxAge: days * MS_PER_DAY };
  res.cookie(NAME, refreshToken, settings);
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(NAME, SETTINGS);
}

export function readRefreshCookie(res: Response): string | undefined {
  const token = IN_HEADER.exec(res.req.headers.cookie ?? '')?.[1];
  return token;
}
