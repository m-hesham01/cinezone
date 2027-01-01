import { randomUUID } from 'node:crypto';
import { startMongo } from '@cinezone/testing';
import { verify } from '@node-rs/argon2';
import { ConfirmEmail } from '../src/application/confirm-email';
import { RegisterUser } from '../src/application/register-user';
import { StartSession } from '../src/application/start-session';
import { Argon2PasswordHasher } from '../src/infrastructure/argon2-password-hasher';
import { MongoSessionStore } from '../src/infrastructure/mongo-session-store';
import { MongoUserStore } from '../src/infrastructure/mongo-user-store';

let mongo: Awaited<ReturnType<typeof startMongo>>;
let registerUser: RegisterUser;
let confirmEmail: ConfirmEmail;

const PASSWORD = 'a-long-password';
const users = () => mongo.connection.collection('users');
const outbox = () => mongo.connection.collection('outbox');
const register = (email: string, correlationId = randomUUID(), password = PASSWORD) =>
  registerUser.execute({ email, password, correlationId });
const confirm = (token: string, password = PASSWORD) =>
  confirmEmail.execute({ token, password, correlationId: randomUUID() });
const SIGNED_IN = { accessToken: 'access token', refreshToken: expect.any(String) };
const findUser = () => users().findOne({ email: 'layla@example.com' });

/** The links emailed so far, oldest first. */
async function sentTokens(): Promise<string[]> {
  const events = await outbox()
    .find({ 'event.data.link': { $exists: true } })
    .toArray();
  const tokens = events.map(({ event }) => event.data.link.split('#')[1]);
  return tokens;
}

beforeAll(async () => {
  mongo = await startMongo();
  const store = new MongoUserStore(mongo.connection);
  await store.prepare();
  const settings = { appUrl: 'https://cinezone.test', confirmationHours: 24 };
  const sessions = new MongoSessionStore(mongo.connection);
  await sessions.prepare();
  const passwords = new Argon2PasswordHasher();
  const startSession = new StartSession({ sign: async () => 'access token' }, sessions, 7);
  confirmEmail = new ConfirmEmail(store, passwords, startSession);
  registerUser = new RegisterUser(store, passwords, settings);
});

afterAll(async () => {
  await mongo?.connection.close();
  await mongo?.container.stop();
});

beforeEach(async () => {
  await Promise.all([users().deleteMany({}), outbox().deleteMany({})]);
});

it('stores the password only as an argon2id hash', async () => {
  await register('layla@example.com');

  const user = await users().findOne({ email: 'layla@example.com' });
  expect(user?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  expect(await verify(user?.passwordHash, PASSWORD)).toBe(true);
  expect(JSON.stringify(user)).not.toContain(PASSWORD);
});

it('confirms an email once, even when its link is opened many times at once', async () => {
  await register('layla@example.com');
  const [token = ''] = await sentTokens();
  const answers = await Promise.all(Array.from({ length: 5 }, () => confirm(token)));

  expect(answers.filter((answer) => answer !== 'link-not-valid')).toEqual([SIGNED_IN]);
  expect((await findUser())?.emailConfirmation).toBeNull();
});

it('refuses an expired link', async () => {
  await register('layla@example.com');
  const [token = ''] = await sentTokens();
  const expired = { $set: { 'emailConfirmation.expiresAt': new Date(Date.now() - 1) } };
  await users().updateOne({ email: 'layla@example.com' }, expired);

  expect(await confirm(token)).toBe('link-not-valid');
});

it('only accepts the newest link, which belongs to the newest password', async () => {
  await register('layla@example.com', randomUUID(), 'password-of-a-stranger');
  await register('layla@example.com');
  const [oldToken = '', newToken = ''] = await sentTokens();

  expect(await confirm(oldToken)).toBe('link-not-valid');
  expect(await confirm(newToken)).toEqual(SIGNED_IN);
  expect(await verify((await findUser())?.passwordHash, PASSWORD)).toBe(true);
});

it("never confirms a stranger's password, and lets a typo be corrected", async () => {
  await register('layla@example.com', randomUUID(), 'password-of-a-stranger');
  const [token = ''] = await sentTokens();

  expect(await confirm(token)).toBe('wrong-password');
  expect((await findUser())?.emailConfirmation).not.toBeNull();
  expect(await confirm(token, 'password-of-a-stranger')).toEqual(SIGNED_IN);
});

it('changes nothing when a confirmed email signs up again', async () => {
  await register('layla@example.com');
  const [token = ''] = await sentTokens();
  await confirm(token);
  const before = await findUser();
  await register('layla@example.com', randomUUID(), 'password-of-a-stranger');

  expect(await findUser()).toEqual(before);
  expect(await sentTokens()).toHaveLength(1);
});

it('makes one account when the same email registers many times at once', async () => {
  await Promise.all(Array.from({ length: 8 }, () => register('layla@example.com')));

  const kinds = (await outbox().find().toArray()).map(({ event }) => event.data.kind ?? event.type);
  const emails = Array.from({ length: 8 }, () => 'confirm-email');
  expect(await users().countDocuments()).toBe(1);
  expect(kinds.sort()).toEqual(['UserRegistered', ...emails]);
});

it('keeps no account when its events cannot be saved', async () => {
  await expect(register('layla@example.com', 'not-a-uuid' as never)).rejects.toThrow();

  expect(await users().countDocuments()).toBe(0);
});
