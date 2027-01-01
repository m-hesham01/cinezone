import { addHealthRoute, createHttpApp, type ErrorLogger, type HealthCheck } from '@cinezone/http';
import { Router, type Express } from 'express';
import { createAuthRoutes, type AuthUseCases } from './auth-routes';

interface IdentityDependencies extends AuthUseCases {
  logger: ErrorLogger;
  health: HealthCheck;
}

export function createApp({ logger, health, ...useCases }: IdentityDependencies): Express {
  const routes = Router();

  addHealthRoute(routes, health);
  routes.use(createAuthRoutes(useCases));

  const app = createHttpApp({ logger, requestIds: 'forwarded', routes });
  return app;
}
