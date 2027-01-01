import { startServer } from '@cinezone/http';
import mongoose from 'mongoose';
import { pino } from 'pino';
import { loadConfig, type Config } from './config';
import { startConsumer } from './consumer';
import { createApp } from './http/app';

const logger = pino({ name: 'notification' });

async function start(config: Config): Promise<void> {
  const connection = await mongoose.createConnection(config.MONGO_URL).asPromise();
  const stopConsumer = await startConsumer(config, connection, logger);

  const database = connection.getClient().db();
  const health = {
    check: () => database.command({ ping: 1 }),
    timeoutMs: config.HEALTH_TIMEOUT_MS,
  };
  const app = createApp(logger, health);
  const close = async () => {
    await stopConsumer();
    await connection.close();
  };
  startServer({ app, port: config.PORT, logger, close });
}

start(loadConfig(process.env)).catch((error: unknown) => {
  logger.fatal({ err: error }, 'notification could not start');
  process.exit(1);
});
