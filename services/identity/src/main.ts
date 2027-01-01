import { pino } from 'pino';
import { loadConfig } from './config';
import { createApp } from './http/app';

const logger = pino({ name: 'identity' });
const config = loadConfig(process.env);
const app = createApp(logger);

app.listen(config.PORT, (error) => {
  if (error) throw error;
  logger.info({ port: config.PORT }, 'identity is listening');
});
