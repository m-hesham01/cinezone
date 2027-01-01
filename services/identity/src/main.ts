import mongoose from 'mongoose';
import { pino } from 'pino';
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

  const registerUser = new RegisterUser(users, new Argon2PasswordHasher(), {
    appUrl: config.APP_URL,
    confirmationHours: config.CONFIRMATION_LINK_HOURS,
  });
  const app = createApp({ logger, registerUser });
  app.listen(config.PORT, (error) => {
    if (error) throw error;
    logger.info({ port: config.PORT }, 'identity is listening');
  });
}

start(loadConfig(process.env)).catch((error: unknown) => {
  logger.fatal({ err: error }, 'identity could not start');
  process.exit(1);
});
