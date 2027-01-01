import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/** The token is random enough that a fast hash is safe, unlike for passwords. */
export function hashToken(token: string): string {
  const hash = createHash('sha256').update(token).digest('hex');
  return hash;
}

export function createToken(): string {
  const token = randomBytes(TOKEN_BYTES).toString('base64url');
  return token;
}
