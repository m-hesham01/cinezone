import type { RequestHandler } from 'express';

/**
 * Lets browsers send JSON and read answers only when the page comes from one of CineZone's own
 * origins. Before sending JSON to another origin, a browser asks with an OPTIONS request.
 */
export function allowOrigins(allowedOrigins: readonly string[]): RequestHandler {
  return (req, res, next) => {
    const { origin } = req.headers;
    res.vary('Origin');
    const isAllowed = origin !== undefined && allowedOrigins.includes(origin);
    if (isAllowed) res.set('Access-Control-Allow-Origin', origin);

    const isAsking = req.method === 'OPTIONS' && 'access-control-request-method' in req.headers;
    if (isAllowed && isAsking) {
      res.set('Access-Control-Allow-Methods', 'GET, POST');
      res.set('Access-Control-Allow-Headers', 'Content-Type');
      res.sendStatus(204);
      return;
    }
    next();
  };
}
