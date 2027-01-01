import { addHealthRoute, createHttpApp, type ErrorLogger, type HealthCheck } from '@cinezone/http';
import { Router, type Express } from 'express';
import { createAuthRoutes, type AuthUseCases } from './auth-routes';
import { createPasswordRoutes, type PasswordUseCases } from './password-routes';
import { createSessionRoutes, type SessionDependencies } from './session-routes';

interface IdentityDependencies extends AuthUseCases, PasswordUseCases, SessionDependencies {
  logger: ErrorLogger;
  health: HealthCheck;
}

export function createApp({ logger, health, ...dependencies }: IdentityDependencies): Express {
  const routes = Router();

  addHealthRoute(routes, health);
  routes.use(createAuthRoutes(dependencies));
  routes.use(createPasswordRoutes(dependencies));
  routes.use(createSessionRoutes(dependencies));

  const app = createHttpApp({ logger, requestIds: 'forwarded', routes });
  return app;
}
