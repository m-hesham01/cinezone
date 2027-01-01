import type { RequestHandler } from 'express';
import type { ServiceClient } from '../application/service-client';
import type { ForwardedRoute } from './public-routes';

/** Passes a request to a service and its answer back. Each route is listed, so nothing else is. */
export function forwardTo(
  service: ServiceClient,
  { path, needsCookie = false }: ForwardedRoute,
): RequestHandler {
  return async (req, res) => {
    const requestId: string = res.locals.requestId;
    const body = req.body ?? {};
    const cookie = needsCookie ? req.headers.cookie : undefined;
    const answer = await service.send({ method: req.method, path, body, requestId, cookie });
    res.status(answer.status).set(answer.headers).send(answer.body);
  };
}
