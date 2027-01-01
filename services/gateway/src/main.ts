import { pino } from 'pino';
import { CheckHealth } from './application/check-health';
import { loadConfig } from './config';
import { createApp } from './http/app';
import { HttpServiceProbe } from './infrastructure/http-service-probe';

const logger = pino({ name: 'gateway' });
const config = loadConfig(process.env);
const identityProbe = new HttpServiceProbe(config.IDENTITY_URL, config.HEALTH_TIMEOUT_MS);
const checkHealth = new CheckHealth([identityProbe]);
const app = createApp({ checkHealth, logger, webOrigins: config.WEB_ORIGINS });

app.listen(config.PORT, (error) => {
  if (error) throw error;
  logger.info({ port: config.PORT }, 'gateway is listening');
});
