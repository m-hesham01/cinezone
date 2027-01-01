import { addHealthRoute, createHttpApp, type ErrorLogger, type HealthCheck } from '@cinezone/http';
import { Router, type Express } from 'express';

export function createApp(logger: ErrorLogger, health: HealthCheck): Express {
  const routes = Router();

  addHealthRoute(routes, health);

  const app = createHttpApp({ logger, requestIds: 'forwarded', routes });
  return app;
}
