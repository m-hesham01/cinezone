import express, { type Express, type RequestHandler, type Router } from 'express';
import helmet from 'helmet';
import { answerErrors, answerNotFound, type ErrorLogger } from './errors';
import { assignRequestId, type RequestIdSource } from './request-id';

const MAX_BODY_SIZE = '100kb';

interface HttpAppOptions {
  logger: ErrorLogger;
  requestIds: RequestIdSource;
  routes: Router;
  /** Extra handlers that run before the routes, such as the gateway's allowed origins. */
  before?: RequestHandler[];
}

const securityHeaders = helmet({
  // These services only send data, so a browser should load and frame nothing from them.
  contentSecurityPolicy: {
    useDefaults: false,
    directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
  },
  frameguard: { action: 'deny' },
});

/** Every CineZone service is built with this, so none can go without these protections. */
export function createHttpApp({
  logger,
  requestIds,
  routes,
  before = [],
}: HttpAppOptions): Express {
  const app = express();
  app.use(assignRequestId(requestIds), securityHeaders, ...before);
  app.use(express.json({ limit: MAX_BODY_SIZE }));
  app.use(routes);
  app.use(answerNotFound);
  app.use(answerErrors(logger));
  return app;
}
