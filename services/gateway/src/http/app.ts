import express, { type Express } from 'express';
import type { CheckHealth } from '../application/check-health';
import { allowOrigins } from './cors';

export function createApp(checkHealth: CheckHealth, webOrigins: readonly string[]): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(allowOrigins(webOrigins));

  // Says only whether everything is up, never which service is down.
  app.get('/api/v1/health', async (_req, res) => {
    const status = await checkHealth.execute();
    const httpStatus = status === 'ok' ? 200 : 503;
    res.status(httpStatus).json({ status });
  });

  return app;
}
