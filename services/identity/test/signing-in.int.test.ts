import { createPublicKey, randomUUID } from 'node:crypto';
import { startMongo } from '@cinezone/testing';
import { jwtVerify } from 'jose';
import { RefreshSession } from '../src/application/refresh-session';
import type { SendNewCode } from '../src/application/send-new-code';
import { SignIn } from '../src/application/sign-in';
import { SignOut } from '../src/application/sign-out';
import { StartSession } from '../src/application/start-session';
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
let refreshSession: RefreshSession;
let signOut: SignOut;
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
  const rules = { forgottenAfterDays: 1, usedTokensKeptDays: 30 };
  const accessTokens = new JwtSigner(key, 900);
  refreshSession = new RefreshSession({ users: accounts, accessTokens, sessions }, rules);
  signOut = new SignOut(sessions);
  const startSession = new StartSession(accessTokens, sessions, rules);
  const sendNewCode = {} as SendNewCode;
  signIn = new SignIn({ accounts, passwords, sendNewCode, startSession });
});

afterAll(async () => {
  await mongo?.connection.close();
  await mongo?.container.stop();
});

/** Signs Layla in with the right password, unless told otherwise. Null when refused. */
const signLaylaIn = async (
  input: { password?: string; correlationId?: string; keepSignedIn?: boolean } = {},
) => {
  const result = await signIn.execute({
    email: 'layla@example.com',
    password: PASSWORD,
    keepSignedIn: true,
    correlationId: randomUUID(),
    ...input,
  });
  const signedIn = typeof result === 'string' ? null : result;
  return signedIn;
};
const tokens = () =>
  mongo.connection.collection<{ _id: string; expiresAt: Date | null }>('refresh_tokens');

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
  expect(saved).toMatchObject({ userId, isRemembered: true, expiresAt: null, usedAt: null });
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

describe('staying signed in', () => {
  const start = async () => (await signLaylaIn())?.refreshToken ?? '';
  const refresh = async (refreshToken: string) => {
    const refreshed = await refreshSession.execute({ refreshToken, correlationId: randomUUID() });
    return refreshed?.refreshToken;
  };
  const reuses = () =>
    mongo.connection.collection('outbox').countDocuments({
      'event.data.kind': 'refresh-token-reused',
      'event.data.actorId': userId,
    });

  it('swaps a token for a new one that works too', async () => {
    const second = await refresh(await start());
    const third = await refresh(second ?? '');

    expect(third).toMatch(/^[\w-]{43}$/);
    expect(third).not.toBe(second);
  });

  const daysLeft = async (refreshToken: string) => {
    const saved = await tokens().findOne({ _id: hashToken(refreshToken) });
    return ((saved?.expiresAt?.getTime() ?? Infinity) - Date.now()) / MS_PER_DAY;
  };

  it('keeps remembered sessions without an end, and used tokens for 30 days', async () => {
    const first = await start();
    const second = (await refresh(first)) ?? '';

    expect(await daysLeft(second)).toBe(Infinity);
    expect(await daysLeft(first)).toBeCloseTo(30, 1);
  });

  it('gives a session that is not remembered another day on every use', async () => {
    const first = (await signLaylaIn({ keepSignedIn: false }))?.refreshToken ?? '';
    const almostOver = { $set: { expiresAt: new Date(Date.now() + 60_000) } };
    await tokens().updateOne({ _id: hashToken(first) }, almostOver);
    const second = (await refresh(first)) ?? '';

    expect(await daysLeft(second)).toBeCloseTo(1, 1);
    expect(await refresh(second)).toBeDefined();
  });

  it('ends the session, and records it, when a used token comes back', async () => {
    const [first, otherDevice] = [await start(), await start()];
    const second = await refresh(first);
    const before = await reuses();

    expect(await refresh(first)).toBeUndefined();
    expect(await refresh(second ?? '')).toBeUndefined();
    expect(await reuses()).toBe(before + 1);
    expect(await refresh(otherDevice)).toBeDefined();
  });

  it('never gives two people a working token, even when they use it at once', async () => {
    const first = await start();
    const answers = await Promise.all(Array.from({ length: 6 }, () => refresh(first)));
    const winners = answers.filter((token) => token !== undefined);

    expect(winners).toHaveLength(1);
    expect(await refresh(winners[0] ?? '')).toBeUndefined();
  });

  it('refuses an expired token without calling it stolen', async () => {
    const first = await start();
    const before = await reuses();
    const expired = { $set: { expiresAt: new Date(Date.now() - 1) } };
    await tokens().updateOne({ _id: hashToken(first) }, expired);

    expect(await refresh(first)).toBeUndefined();
    expect(await reuses()).toBe(before);
  });

  it('signs out one device and leaves the others', async () => {
    const [phone, laptop] = [await start(), await start()];
    await signOut.execute(phone);

    expect(await refresh(phone)).toBeUndefined();
    expect(await refresh(laptop)).toBeDefined();
  });
});
