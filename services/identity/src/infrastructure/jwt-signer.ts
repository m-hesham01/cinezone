import { createPrivateKey, generateKeyPairSync, type KeyObject } from 'node:crypto';
import { SignJWT } from 'jose';
import type { AccessTokenSigner } from '../application/start-session';
import type { User } from '../domain/user';

const ALGORITHM = 'EdDSA';
const ISSUER = 'cinezone-identity';
const AUDIENCE = 'cinezone';

/** Reads an Ed25519 key in the form that infra/server/setup.sh makes: PKCS #8, DER, base64. */
export function readSigningKey(encoded: string): KeyObject {
  const key = createPrivateKey({
    key: Buffer.from(encoded, 'base64'),
    format: 'der',
    type: 'pkcs8',
  });
  return key;
}

/** For a developer's own computer. Access tokens stop working when the service restarts. */
export function createTemporaryKey(): KeyObject {
  const { privateKey } = generateKeyPairSync('ed25519');
  return privateKey;
}

export class JwtSigner implements AccessTokenSigner {
  constructor(
    private readonly key: KeyObject,
    private readonly lifetimeSeconds: number,
  ) {}

  async sign({ id, role }: User): Promise<string> {
    const issuedAt = Math.floor(Date.now() / 1000);
    const token = await new SignJWT({ role })
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(id)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + this.lifetimeSeconds)
      .sign(this.key);
    return token;
  }
}
