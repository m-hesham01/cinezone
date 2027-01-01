import mongoose from 'mongoose';
import { pino } from 'pino';
import { loadConfig, type Config } from './config';
import { startConsumer } from './consumer';
import { createApp } from './http/app';

const logger = pino({ name: 'notification' });

async function start(config: Config): Promise<void> {
  const connection = await mongoose.createConnection(config.MONGO_URL).asPromise();
  await startConsumer(config, connection, logger);

  createApp(logger).listen(config.PORT, (error) => {
    if (error) throw error;
    logger.info({ port: config.PORT }, 'notification is listening');
  });
}

start(loadConfig(process.env)).catch((error: unknown) => {
  logger.fatal({ err: error }, 'notification could not start');
  process.exit(1);
});
