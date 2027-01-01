import { createHttpApp, type ErrorLogger } from '@cinezone/http';
import { Router, type Express } from 'express';
import { createAuthRoutes, type AuthUseCases } from './auth-routes';

interface IdentityDependencies extends AuthUseCases {
  logger: ErrorLogger;
}

export function createApp({ logger, ...useCases }: IdentityDependencies): Express {
  const routes = Router();

  routes.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  routes.use(createAuthRoutes(useCases));

  const app = createHttpApp({ logger, requestIds: 'forwarded', routes });
  return app;
}
