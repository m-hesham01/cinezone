import { createHttpApp, type ErrorLogger } from '@cinezone/http';
import { Router, type Express } from 'express';
import type { CheckHealth } from '../application/check-health';
import { allowOrigins } from './cors';

interface GatewayDependencies {
  checkHealth: CheckHealth;
  logger: ErrorLogger;
  webOrigins: readonly string[];
}

export function createApp({ checkHealth, logger, webOrigins }: GatewayDependencies): Express {
  const routes = Router();

  // Says only whether everything is up, never which service is down.
  routes.get('/api/v1/health', async (_req, res) => {
    const status = await checkHealth.execute();
    const httpStatus = status === 'ok' ? 200 : 503;
    res.status(httpStatus).json({ status });
  });

  const before = [allowOrigins(webOrigins)];
  const app = createHttpApp({ logger, requestIds: 'generated', routes, before });
  return app;
}
