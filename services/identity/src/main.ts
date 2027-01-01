import { AccountEmailRequested, AuditRecorded, UserRegistered } from '@cinezone/contracts';
import { startServer } from '@cinezone/http';
import {
  createTopics,
  KafkaEventPublisher,
  OutboxRelay,
  type OutboxDocument,
} from '@cinezone/messaging';
import mongoose, { type Connection } from 'mongoose';
import { pino } from 'pino';
import { ConfirmEmail } from './application/confirm-email';
import { ConfirmationCodes } from './application/confirmation-codes';
import { RegisterUser } from './application/register-user';
import { RefreshSession } from './application/refresh-session';
import { RequestPasswordReset } from './application/request-password-reset';
import { ResetPassword } from './application/reset-password';
import { SendNewCode } from './application/send-new-code';
import { SignIn } from './application/sign-in';
import { SignOut } from './application/sign-out';
import { StartSession } from './application/start-session';
import { loadConfig, type Config } from './config';
import { createApp } from './http/app';
import { Argon2PasswordHasher } from './infrastructure/argon2-password-hasher';
import { createTemporaryKey, JwtSigner, readSigningKey } from './infrastructure/jwt-signer';
import { MongoCodeLimiter } from './infrastructure/mongo-code-limiter';
import { MongoPasswordResets } from './infrastructure/mongo-password-resets';
import { MongoSessionStore } from './infrastructure/mongo-session-store';
import { MongoUserStore } from './infrastructure/mongo-user-store';

const logger = pino({ name: 'identity' });

async function start(config: Config): Promise<void> {
  const connection = await mongoose.createConnection(config.MONGO_URL).asPromise();
  const users = new MongoUserStore(connection);
  await users.prepare();
  const stopPublishing = await startPublishing(config, connection);

  const passwords = new Argon2PasswordHasher();
  const limiter = new MongoCodeLimiter(connection, config.CONFIRMATION_CODES_PER_HOUR);
  await limiter.prepare();
  const codes = new ConfirmationCodes(limiter, passwords, {
    validMinutes: config.CONFIRMATION_CODE_MINUTES,
    attempts: config.CONFIRMATION_CODE_ATTEMPTS,
  });
  const registerUser = new RegisterUser(users, passwords, codes);
  const sessionUseCases = await createSessionUseCases(config, {
    connection,
    users,
    passwords,
    codes,
  });
  const database = connection.getClient().db();
  const health = {
    check: () => database.command({ ping: 1 }),
    timeoutMs: config.HEALTH_TIMEOUT_MS,
  };
  const app = createApp({
    logger,
    health,
    registerUser,
    ...sessionUseCases,
    lifetimes: {
      accessTokenSeconds: config.ACCESS_TOKEN_SECONDS,
      cookieDays: config.REMEMBERED_COOKIE_DAYS,
    },
  });
  const close = async () => {
    await stopPublishing();
    await connection.close();
  };
  startServer({ app, port: config.PORT, logger, close });
}

interface SessionParts {
  connection: Connection;
  users: MongoUserStore;
  passwords: Argon2PasswordHasher;
  codes: ConfirmationCodes;
}

async function createSessionUseCases(config: Config, parts: SessionParts) {
  const { connection, users, passwords, codes } = parts;
  const sessions = new MongoSessionStore(connection);
  await sessions.prepare();
  if (!config.ACCESS_TOKEN_KEY) logger.warn('no ACCESS_TOKEN_KEY, using a temporary one');
  const key = config.ACCESS_TOKEN_KEY
    ? readSigningKey(config.ACCESS_TOKEN_KEY)
    : createTemporaryKey();
  const accessTokens = new JwtSigner(key, config.ACCESS_TOKEN_SECONDS);
  const rules = {
    forgottenAfterDays: config.FORGOTTEN_SESSION_DAYS,
    usedTokensKeptDays: config.USED_TOKEN_DAYS,
  };
  const startSession = new StartSession(accessTokens, sessions, rules);
  const sendNewCode = new SendNewCode(users, codes);
  const signIn = new SignIn({ accounts: users, passwords, sendNewCode, startSession });
  const confirmEmail = new ConfirmEmail({ users, passwords, sendNewCode, startSession });
  const refreshSession = new RefreshSession({ users, accessTokens, sessions }, rules);
  const signOut = new SignOut(sessions);
  const resets = new MongoPasswordResets(connection, sessions);
  const requestReset = new RequestPasswordReset(users, resets, codes);
  const resetPassword = new ResetPassword({ resets, passwords, requestReset, startSession });
  return { signIn, confirmEmail, refreshSession, signOut, requestReset, resetPassword };
}

/** Sends what the outbox holds to Kafka. Returns how to stop it. */
async function startPublishing(config: Config, connection: Connection) {
  await createTopics(config.KAFKA_BROKERS, [UserRegistered, AccountEmailRequested, AuditRecorded]);
  const publisher = new KafkaEventPublisher({
    brokers: config.KAFKA_BROKERS,
    clientId: 'identity',
    deliveryTimeoutMs: config.KAFKA_DELIVERY_TIMEOUT_MS,
  });
  await publisher.connect();
  const relay = new OutboxRelay({
    collection: connection.collection<OutboxDocument>('outbox'),
    publisher,
    logger,
    pollMs: config.OUTBOX_POLL_MS,
    batchSize: config.OUTBOX_BATCH_SIZE,
  });
  relay.start();
  const stop = async () => {
    await relay.stop();
    await publisher.disconnect();
  };
  return stop;
}

start(loadConfig(process.env)).catch((error: unknown) => {
  logger.fatal({ err: error }, 'identity could not start');
  process.exit(1);
});
