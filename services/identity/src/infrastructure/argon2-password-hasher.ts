import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../application/confirmation-codes';
import type { PasswordVerifier } from '../application/sign-in';

/** OWASP's recommended minimum for argon2id, which is this library's default algorithm. */
const ARGON2ID_COST = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export class Argon2PasswordHasher implements PasswordHasher, PasswordVerifier {
  async hash(password: string): Promise<string> {
    const passwordHash = await hash(password, ARGON2ID_COST);
    return passwordHash;
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    const isRight = await verify(passwordHash, password);
    return isRight;
  }
}
