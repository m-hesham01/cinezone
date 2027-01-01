import { addRoute, createHttpApp, type ErrorLogger } from '@cinezone/http';
import { Router, type Express } from 'express';
import type { CheckHealth } from '../application/check-health';
import type { ServiceClient } from '../application/service-client';
import { allowOrigins } from './cors';
import { createDocsRoutes, DOCS_PATH } from './docs';
import { forwardTo } from './forward';
import { API_PATH, FORWARDED_ROUTES, health, type ForwardedService } from './public-routes';

interface GatewayDependencies {
  checkHealth: CheckHealth;
  services: Record<ForwardedService, ServiceClient>;
  logger: ErrorLogger;
  webOrigins: readonly string[];
}

export function createApp({
  checkHealth,
  services,
  logger,
  webOrigins,
}: GatewayDependencies): Express {
  const api = Router();

  // Says only whether everything is up, never which service is down.
  addRoute(api, health, async (_body, res) => {
    const status = await checkHealth.execute();
    const httpStatus = status === 'ok' ? 200 : 503;
    res.status(httpStatus).json({ status });
  });

  for (const { service, method, path } of FORWARDED_ROUTES) {
    api[method](path, forwardTo(services[service], path));
  }

  const routes = Router();
  routes.use(API_PATH, api);
  routes.use(DOCS_PATH, createDocsRoutes());

  const before = [allowOrigins(webOrigins)];
  const app = createHttpApp({ logger, requestIds: 'generated', routes, before });
  return app;
}
