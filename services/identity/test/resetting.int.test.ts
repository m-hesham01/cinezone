import { randomUUID } from 'node:crypto';
import { startMongo } from '@cinezone/testing';
import { verify } from '@node-rs/argon2';
import { ConfirmationCodes } from '../src/application/confirmation-codes';
import { RequestPasswordReset } from '../src/application/request-password-reset';
import { ResetPassword } from '../src/application/reset-password';
import { StartSession } from '../src/application/start-session';
import { Argon2PasswordHasher } from '../src/infrastructure/argon2-password-hasher';
import { MongoCodeLimiter } from '../src/infrastructure/mongo-code-limiter';
import { MongoPasswordResets } from '../src/infrastructure/mongo-password-resets';
import { MongoSessionStore } from '../src/infrastructure/mongo-session-store';
import { MongoUserStore } from '../src/infrastructure/mongo-user-store';

const EMAIL = 'layla@example.com';
const NEW_PASSWORD = 'a-brand-new-password';
const RULES = { forgottenAfterDays: 1, usedTokensKeptDays: 30 };
const userId = randomUUID();

let mongo: Awaited<ReturnType<typeof startMongo>>;
let requestReset: RequestPasswordReset;
let resetPassword: ResetPassword;
let startSession: StartSession;
let store: MongoUserStore;

const collection = (name: string) => mongo.connection.collection<{ _id: string }>(name);
const ask = () => requestReset.execute({ email: EMAIL, correlationId: randomUUID() });
const reset = (code: string, correlationId = randomUUID()) => {
  const choice = { password: NEW_PASSWORD, keepSignedIn: true };
  return resetPassword.execute({ email: EMAIL, code, correlationId, ...choice });
};
const findPasswordHash = async () => (await store.findByEmail(EMAIL))?.passwordHash ?? '';
const countSessions = () => collection('refresh_tokens').countDocuments({ userId });

async function sentCodes(): Promise<string[]> {
  const events = await mongo.connection
    .collection('outbox')
    .find({ 'event.data.kind': 'reset-password' })
    .toArray();
  const codes = events.map(({ event }) => event.data.code);
  return codes;
}

/** Any code but this one. */
const wrong = (code: string) => (code === '000000' ? '000001' : '000000');

beforeAll(async () => {
  mongo = await startMongo();
  store = new MongoUserStore(mongo.connection);
  const sessions = new MongoSessionStore(mongo.connection);
  const limiter = new MongoCodeLimiter(mongo.connection, 5);
  await Promise.all([store.prepare(), sessions.prepare(), limiter.prepare()]);
  const passwords = new Argon2PasswordHasher();
  const codes = new ConfirmationCodes(limiter, passwords, { validMinutes: 10, attempts: 5 });
  const resets = new MongoPasswordResets(mongo.connection, sessions);
  startSession = new StartSession({ sign: async () => 'access token' }, sessions, RULES);
  requestReset = new RequestPasswordReset(store, resets, codes);
  resetPassword = new ResetPassword({ resets, passwords, requestReset, startSession });
});

afterAll(async () => {
  await mongo?.connection.close();
  await mongo?.container.stop();
});

beforeEach(async () => {
  const names = ['users', 'outbox', 'code_counts', 'refresh_tokens'];
  await Promise.all(names.map((name) => collection(name).deleteMany({})));
  const account = { email: EMAIL, passwordHash: 'old', role: 'moviegoer', emailConfirmation: null };
  await collection('users').insertOne({ _id: userId, ...account, createdAt: new Date() } as {
    _id: string;
  });
});

it('changes the password once, ends every session and starts a new one', async () => {
  const user = await store.findByEmail(EMAIL);
  const device = { user: user!, isRemembered: true, correlationId: randomUUID() };
  await Promise.all([startSession.execute(device), startSession.execute(device)]);
  await ask();
  const [code = ''] = await sentCodes();
  const answers = await Promise.all(Array.from({ length: 5 }, () => reset(code)));

  expect(answers.filter((answer) => typeof answer !== 'string')).toHaveLength(1);
  expect(await verify(await findPasswordHash(), NEW_PASSWORD)).toBe(true);
  expect(await countSessions()).toBe(1);
  const audited = { 'event.data.kind': 'password-reset', 'event.data.actorId': userId };
  expect(await mongo.connection.collection('outbox').countDocuments(audited)).toBe(1);
  expect(await reset(code)).toBe('code-not-valid');
});

it('swaps the code after five wrong attempts, and keeps the password', async () => {
  await ask();
  const [first = ''] = await sentCodes();
  for (let attempt = 1; attempt < 5; attempt += 1) {
    expect(await reset(wrong(first))).toBe('code-not-valid');
  }
  expect(await reset(wrong(first))).toBe('new-code-sent');
  const [, second = ''] = await sentCodes();

  expect(await findPasswordHash()).toBe('old');
  if (second !== first) expect(await reset(first)).toBe('code-not-valid');
  expect(await reset(second)).toMatchObject({ accessToken: 'access token' });
});

it('refuses an expired code', async () => {
  await ask();
  const [code = ''] = await sentCodes();
  const expired = { $set: { 'passwordReset.expiresAt': new Date(Date.now() - 1) } };
  await mongo.connection.collection('users').updateOne({ email: EMAIL }, expired);

  expect(await reset(code)).toBe('code-not-valid');
});

it('keeps the old password and every session when the change cannot be recorded', async () => {
  const user = await store.findByEmail(EMAIL);
  await startSession.execute({ user: user!, isRemembered: true, correlationId: randomUUID() });
  await ask();
  const [code = ''] = await sentCodes();
  await expect(reset(code, 'not-a-uuid' as never)).rejects.toThrow();

  expect(await findPasswordHash()).toBe('old');
  expect(await countSessions()).toBe(1);
});

it('never hands out the waiting code with the account', async () => {
  await ask();

  expect(await store.findByEmail(EMAIL)).not.toHaveProperty('passwordReset');
});
