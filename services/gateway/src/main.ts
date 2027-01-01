import { startServer } from '@cinezone/http';
import { pino } from 'pino';
import { CheckHealth } from './application/check-health';
import { loadConfig } from './config';
import { createApp } from './http/app';
import { HttpServiceClient } from './infrastructure/http-service-client';
import { HttpServiceProbe } from './infrastructure/http-service-probe';

const logger = pino({ name: 'gateway' });
const config = loadConfig(process.env);
const serviceUrls = [config.IDENTITY_URL, config.NOTIFICATION_URL];
const probes = serviceUrls.map((url) => new HttpServiceProbe(url, config.HEALTH_TIMEOUT_MS));
const checkHealth = new CheckHealth(probes);
const identity = new HttpServiceClient(config.IDENTITY_URL, config.SERVICE_TIMEOUT_MS);
const app = createApp({
  checkHealth,
  services: { identity },
  logger,
  webOrigins: config.WEB_ORIGINS,
});

startServer({ app, port: config.PORT, logger });
