import type { RequestHandler } from 'express';

/**
 * Lets browsers send JSON and read answers only when the page comes from one of CineZone's own
 * origins. Before sending JSON to another origin, a browser asks with an OPTIONS request.
 */
export function allowOrigins(allowedOrigins: readonly string[]): RequestHandler {
  return (req, res, next) => {
    const { origin } = req.headers;
    res.vary('Origin');
    // Answers with the address from our own list, never with what the request claims.
    const allowed = allowedOrigins.find((ours) => ours === origin);
    if (allowed) {
      res.set('Access-Control-Allow-Origin', allowed);
      // Lets the cookie that keeps people signed in travel along.
      res.set('Access-Control-Allow-Credentials', 'true');
    }

    const isAsking = req.method === 'OPTIONS' && 'access-control-request-method' in req.headers;
    if (allowed && isAsking) {
      res.set('Access-Control-Allow-Methods', 'GET, POST');
      res.set('Access-Control-Allow-Headers', 'Content-Type');
      res.sendStatus(204);
      return;
    }
    next();
  };
}
