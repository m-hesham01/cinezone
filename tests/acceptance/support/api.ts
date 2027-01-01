import { randomUUID } from 'node:crypto';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
export const VALID_PASSWORD = 'popcorn-and-trailers';
/** Far above network noise, far below the time it takes to hash a password twice. */
export const SAME_TIME_MS = 500;

export interface Answer {
  status: number;
  body: {
    message?: string;
    code?: string;
    title?: string;
    instance?: string;
    accessToken?: string;
    refreshToken?: string;
  };
  cookie: string | null;
  durationMs: number;
}

export async function post(path: string, input: object, cookie?: string): Promise<Answer> {
  const startedAt = performance.now();
  const response = await fetch(`${API_URL}/api/v1/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(input),
  });
  const body = (await response.json()) as Answer['body'];
  const durationMs = performance.now() - startedAt;
  const setCookie = response.headers.get('set-cookie');
  return { status: response.status, body, cookie: setCookie, durationMs };
}

export const register = (email: string, password: string) => post('register', { email, password });
export const enterCode = (email: string, code: string) =>
  post('confirm-email', { email, code, password: VALID_PASSWORD, refreshTokenIn: 'body' });

/** Any code but this one. */
export const wrongCode = (code: string) => (code === '000000' ? '000001' : '000000');

export const newEmail = () => `layla-${randomUUID()}@example.com`;
