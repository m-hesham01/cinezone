import { createHttpApp, type ErrorLogger } from '@cinezone/http';
import { Router, type Express } from 'express';

export function createApp(logger: ErrorLogger): Express {
  const routes = Router();

  routes.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const app = createHttpApp({ logger, requestIds: 'forwarded', routes });
  return app;
}
