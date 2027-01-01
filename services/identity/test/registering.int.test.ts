import { randomUUID } from 'node:crypto';
import { startMongo } from '@cinezone/testing';
import { verify } from '@node-rs/argon2';
import { RegisterUser } from '../src/application/register-user';
import { Argon2PasswordHasher } from '../src/infrastructure/argon2-password-hasher';
import { MongoUserStore } from '../src/infrastructure/mongo-user-store';

let mongo: Awaited<ReturnType<typeof startMongo>>;
let registerUser: RegisterUser;

const PASSWORD = 'a-long-password';
const users = () => mongo.connection.collection('users');
const outbox = () => mongo.connection.collection('outbox');
const register = (email: string, correlationId = randomUUID()) =>
  registerUser.execute({ email, password: PASSWORD, correlationId });

beforeAll(async () => {
  mongo = await startMongo();
  const store = new MongoUserStore(mongo.connection);
  await store.prepare();
  const settings = { appUrl: 'https://cinezone.test', confirmationHours: 24 };
  registerUser = new RegisterUser(store, new Argon2PasswordHasher(), settings);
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

it('makes one account when the same email registers many times at once', async () => {
  await Promise.all(Array.from({ length: 8 }, () => register('layla@example.com')));

  const kinds = (await outbox().find().toArray()).map(({ event }) => event.data.kind ?? event.type);
  const attempts = Array.from({ length: 7 }, () => 'sign-up-attempt');
  expect(await users().countDocuments()).toBe(1);
  expect(kinds.sort()).toEqual(['UserRegistered', 'confirm-email', ...attempts]);
});

it('keeps no account when its events cannot be saved', async () => {
  await expect(register('layla@example.com', 'not-a-uuid' as never)).rejects.toThrow();

  expect(await users().countDocuments()).toBe(0);
});
