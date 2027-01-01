import { createHttpApp, type ErrorLogger } from '@cinezone/http';
import { Router, type Express } from 'express';
import type { RegisterUser } from '../application/register-user';
import { createAuthRoutes } from './auth-routes';

interface IdentityDependencies {
  logger: ErrorLogger;
  registerUser: RegisterUser;
}

export function createApp({ logger, registerUser }: IdentityDependencies): Express {
  const routes = Router();

  routes.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  routes.use(createAuthRoutes(registerUser));

  const app = createHttpApp({ logger, requestIds: 'forwarded', routes });
  return app;
}
