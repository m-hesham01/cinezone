import { randomUUID } from 'node:crypto';
import { startMongo } from '@cinezone/testing';
import { verify } from '@node-rs/argon2';
import { ConfirmationCodes } from '../src/application/confirmation-codes';
import { ConfirmEmail } from '../src/application/confirm-email';
import { RegisterUser } from '../src/application/register-user';
import { SendNewCode } from '../src/application/send-new-code';
import { StartSession } from '../src/application/start-session';
import { Argon2PasswordHasher } from '../src/infrastructure/argon2-password-hasher';
import { MongoCodeLimiter } from '../src/infrastructure/mongo-code-limiter';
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
const confirm = (code: string) =>
  confirmEmail.execute({
    keepSignedIn: true,
    email: 'layla@example.com',
    code,
    password: PASSWORD,
    correlationId: randomUUID(),
  });
const SIGNED_IN = {
  accessToken: 'access token',
  refreshToken: expect.any(String),
  isRemembered: true,
};
const findUser = () => users().findOne({ email: 'layla@example.com' });

/** The codes emailed so far, oldest first. */
async function sentCodes(): Promise<string[]> {
  const events = await outbox()
    .find({ 'event.data.code': { $exists: true } })
    .toArray();
  const codes = events.map(({ event }) => event.data.code);
  return codes;
}

/** Any code but this one. */
const wrong = (code: string) => (code === '000000' ? '000001' : '000000');

beforeAll(async () => {
  mongo = await startMongo();
  const store = new MongoUserStore(mongo.connection);
  await store.prepare();
  const sessions = new MongoSessionStore(mongo.connection);
  await sessions.prepare();
  const passwords = new Argon2PasswordHasher();
  const startSession = new StartSession({ sign: async () => 'access token' }, sessions, {
    forgottenAfterDays: 1,
    usedTokensKeptDays: 30,
  });
  const limiter = new MongoCodeLimiter(mongo.connection, 5);
  await limiter.prepare();
  const codes = new ConfirmationCodes(limiter, passwords, { validMinutes: 10, attempts: 5 });
  confirmEmail = new ConfirmEmail({
    users: store,
    passwords,
    sendNewCode: new SendNewCode(store, codes),
    startSession,
  });
  registerUser = new RegisterUser(store, passwords, codes);
});

afterAll(async () => {
  await mongo?.connection.close();
  await mongo?.container.stop();
});

beforeEach(async () => {
  const collections = ['users', 'outbox', 'code_counts'];
  const emptied = collections.map((name) => mongo.connection.collection(name).deleteMany({}));
  await Promise.all(emptied);
});

it('stores the password only as an argon2id hash', async () => {
  await register('layla@example.com');

  const user = await users().findOne({ email: 'layla@example.com' });
  expect(user?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  expect(await verify(user?.passwordHash, PASSWORD)).toBe(true);
  expect(JSON.stringify(user)).not.toContain(PASSWORD);
});

it('confirms an email once, even when its code is sent many times at once', async () => {
  await register('layla@example.com');
  const [code = ''] = await sentCodes();
  const answers = await Promise.all(Array.from({ length: 5 }, () => confirm(code)));

  expect(answers.filter((answer) => answer !== 'code-not-valid')).toEqual([SIGNED_IN]);
  expect((await findUser())?.emailConfirmation).toBeNull();
});

it('stores the code only as an argon2id hash', async () => {
  await register('layla@example.com');
  const [code = ''] = await sentCodes();

  expect(await verify((await findUser())?.emailConfirmation.codeHash, code)).toBe(true);
});

it('refuses an expired code', async () => {
  await register('layla@example.com');
  const [code = ''] = await sentCodes();
  const expired = { $set: { 'emailConfirmation.expiresAt': new Date(Date.now() - 1) } };
  await users().updateOne({ email: 'layla@example.com' }, expired);

  expect(await confirm(code)).toBe('code-not-valid');
});

it('swaps the code after five wrong attempts, even when they come at once', async () => {
  await register('layla@example.com');
  const [first = ''] = await sentCodes();
  // The sixth is either too late for the first code, or an attempt at the second.
  const guesses = await Promise.all(Array.from({ length: 6 }, () => confirm(wrong(first))));
  const [, second = '', ...more] = await sentCodes();

  expect(guesses.filter((answer) => answer === 'new-code-sent')).toHaveLength(1);
  expect(more).toHaveLength(0);
  if (second !== first) expect(await confirm(first)).toBe('code-not-valid');
  expect(await confirm(second)).toEqual(SIGNED_IN);
});

it('never confirms the password of someone else who signed up since', async () => {
  await register('layla@example.com');
  await register('layla@example.com', randomUUID(), 'password-of-a-stranger');
  const [, strangersCode = ''] = await sentCodes();

  expect(await confirm(strangersCode)).toBe('sign-up-replaced');
  expect((await findUser())?.emailConfirmation).not.toBeNull();

  await register('layla@example.com');
  const [, , newest = ''] = await sentCodes();
  expect(await confirm(newest)).toEqual(SIGNED_IN);
  expect(await verify((await findUser())?.passwordHash, PASSWORD)).toBe(true);
});

it('sends at most five codes an hour, then starts counting again', async () => {
  const signUps = await Promise.all(Array.from({ length: 7 }, () => register('layla@example.com')));
  expect(signUps.filter((result) => result === 'accepted')).toHaveLength(5);
  expect(await sentCodes()).toHaveLength(5);

  const hourIsOver = { $set: { expiresAt: new Date(Date.now() - 1) } };
  await mongo.connection.collection('code_counts').updateOne({}, hourIsOver);
  expect(await register('layla@example.com')).toBe('accepted');
});

it('changes nothing when a confirmed email signs up again', async () => {
  await register('layla@example.com');
  const [code = ''] = await sentCodes();
  await confirm(code);
  const before = await findUser();
  const again = await register('layla@example.com', randomUUID(), 'password-of-a-stranger');

  expect(again).toBe('email-taken');
  expect(await findUser()).toEqual(before);
  expect(await sentCodes()).toHaveLength(1);
});

it('makes one account when the same email registers many times at once', async () => {
  await Promise.all(Array.from({ length: 4 }, () => register('layla@example.com')));

  const kinds = (await outbox().find().toArray()).map(({ event }) => event.data.kind ?? event.type);
  const emails = Array.from({ length: 4 }, () => 'confirm-email');
  expect(await users().countDocuments()).toBe(1);
  expect(kinds.sort()).toEqual(['UserRegistered', ...emails]);
});

it('keeps no account when its events cannot be saved', async () => {
  await expect(register('layla@example.com', 'not-a-uuid' as never)).rejects.toThrow();

  expect(await users().countDocuments()).toBe(0);
});
