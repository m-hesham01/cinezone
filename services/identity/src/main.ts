import { AccountEmailRequested, UserRegistered } from '@cinezone/contracts';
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
import { RegisterUser } from './application/register-user';
import { loadConfig, type Config } from './config';
import { createApp } from './http/app';
import { Argon2PasswordHasher } from './infrastructure/argon2-password-hasher';
import { MongoUserStore } from './infrastructure/mongo-user-store';

const logger = pino({ name: 'identity' });

async function start(config: Config): Promise<void> {
  const connection = await mongoose.createConnection(config.MONGO_URL).asPromise();
  const users = new MongoUserStore(connection);
  await users.prepare();
  const stopPublishing = await startPublishing(config, connection);

  const registerUser = new RegisterUser(users, new Argon2PasswordHasher(), {
    appUrl: config.APP_URL,
    confirmationHours: config.CONFIRMATION_LINK_HOURS,
  });
  const confirmEmail = new ConfirmEmail(users);
  const database = connection.getClient().db();
  const health = {
    check: () => database.command({ ping: 1 }),
    timeoutMs: config.HEALTH_TIMEOUT_MS,
  };
  const app = createApp({ logger, health, registerUser, confirmEmail });
  const close = async () => {
    await stopPublishing();
    await connection.close();
  };
  startServer({ app, port: config.PORT, logger, close });
}

/** Sends what the outbox holds to Kafka. Returns how to stop it. */
async function startPublishing(config: Config, connection: Connection) {
  await createTopics(config.KAFKA_BROKERS, [UserRegistered, AccountEmailRequested]);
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
