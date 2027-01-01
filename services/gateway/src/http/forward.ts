import type { RequestHandler } from 'express';
import type { ServiceClient } from '../application/service-client';

/** Passes a request to a service and its answer back. Each route is listed, so nothing else is. */
export function forwardTo(service: ServiceClient, path: string): RequestHandler {
  return async (req, res) => {
    const requestId: string = res.locals.requestId;
    const body = req.body ?? {};
    const answer = await service.send({ method: req.method, path, body, requestId });
    res.status(answer.status).type(answer.contentType).send(answer.body);
  };
}
