import type { RequestHandler } from 'express';

/** Lets browsers read answers only when the page comes from one of CineZone's own origins. */
export function allowOrigins(allowedOrigins: readonly string[]): RequestHandler {
  return (req, res, next) => {
    const { origin } = req.headers;
    res.vary('Origin');
    if (origin && allowedOrigins.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
    }
    next();
  };
}
