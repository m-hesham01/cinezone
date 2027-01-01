import { createPublicKey, randomUUID } from 'node:crypto';
import { startMongo } from '@cinezone/testing';
import { jwtVerify } from 'jose';
import { SignIn } from '../src/application/sign-in';
import { hashToken } from '../src/domain/one-time-token';
import { Argon2PasswordHasher } from '../src/infrastructure/argon2-password-hasher';
import { createTemporaryKey, JwtSigner, readSigningKey } from '../src/infrastructure/jwt-signer';
import { MongoSessionStore } from '../src/infrastructure/mongo-session-store';
import { MongoUserStore } from '../src/infrastructure/mongo-user-store';

const PASSWORD = 'a-long-password';
const MS_PER_DAY = 86_400_000;
// Written out and read back, as on a server.
const encodedKey = createTemporaryKey().export({ format: 'der', type: 'pkcs8' }).toString('base64');
const key = readSigningKey(encodedKey);

let mongo: Awaited<ReturnType<typeof startMongo>>;
let signIn: SignIn;
const userId = randomUUID();

beforeAll(async () => {
  mongo = await startMongo();
  const accounts = new MongoUserStore(mongo.connection);
  const sessions = new MongoSessionStore(mongo.connection);
  const passwords = new Argon2PasswordHasher();
  await Promise.all([accounts.prepare(), sessions.prepare()]);
  await mongo.connection.collection<{ _id: string }>('users').insertOne({
    _id: userId,
    email: 'layla@example.com',
    passwordHash: await passwords.hash(PASSWORD),
    role: 'moviegoer',
    emailConfirmation: null,
    createdAt: new Date(),
  } as { _id: string });
  signIn = new SignIn(
    { accounts, passwords, accessTokens: new JwtSigner(key, 900), sessions },
    { refreshTokenDays: 7, decoyHash: await passwords.hash('nobody') },
  );
});

afterAll(async () => {
  await mongo?.connection.close();
  await mongo?.container.stop();
});

/** Signs Layla in with the right password, unless told otherwise. */
const signLaylaIn = (input: { password?: string; correlationId?: string } = {}) =>
  signIn.execute({
    email: 'layla@example.com',
    password: PASSWORD,
    correlationId: randomUUID(),
    ...input,
  });
const tokens = () =>
  mongo.connection.collection<{ _id: string; expiresAt: Date }>('refresh_tokens');

it('gives an access token that the public key proves, and a refresh token it only keeps hashed', async () => {
  const signedIn = await signLaylaIn();

  const { payload } = await jwtVerify(signedIn?.accessToken ?? '', createPublicKey(key), {
    issuer: 'cinezone-identity',
    audience: 'cinezone',
  });
  expect(payload).toMatchObject({ sub: userId, role: 'moviegoer' });
  expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(900);

  const refreshToken = signedIn?.refreshToken ?? '';
  const saved = await tokens().findOne({ _id: hashToken(refreshToken) });
  const daysLeft = ((saved?.expiresAt.getTime() ?? 0) - Date.now()) / MS_PER_DAY;
  expect(saved).toMatchObject({ userId, usedAt: null });
  expect(daysLeft).toBeCloseTo(7, 1);
  expect(JSON.stringify(saved)).not.toContain(refreshToken);
});

it('starts no session for a wrong password, or when it cannot be recorded', async () => {
  const before = await tokens().countDocuments();

  expect(await signLaylaIn({ password: 'not-her-password' })).toBeNull();
  await expect(signLaylaIn({ correlationId: 'not-a-uuid' })).rejects.toThrow();
  expect(await tokens().countDocuments()).toBe(before);
});

it('has MongoDB delete tokens once they expire', async () => {
  const indexes = await tokens().indexes();

  expect(indexes).toContainEqual(
    expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
  );
});
