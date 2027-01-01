import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const HEADER = 'X-Request-Id';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The gateway makes a new ID for each request; services behind it keep the one it forwards. */
export type RequestIdSource = 'generated' | 'forwarded';

export function assignRequestId(source: RequestIdSource): RequestHandler {
  return (req, res, next) => {
    const forwardedId = source === 'forwarded' ? req.get(HEADER) : undefined;
    const isUsable = forwardedId !== undefined && UUID.test(forwardedId);
    const requestId = isUsable ? forwardedId : randomUUID();
    res.locals.requestId = requestId;
    res.set(HEADER, requestId);
    next();
  };
}
