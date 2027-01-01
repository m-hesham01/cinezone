import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { z } from 'zod';
import {
  HttpProblem,
  internalError,
  invalidRequest,
  notFound,
  payloadTooLarge,
  type problemSchema,
} from './problem';

export interface ErrorLogger {
  error(details: object, message: string): void;
}

/** Express and its body parser put a status on errors caused by the request itself. */
function statusOf(error: unknown): number | undefined {
  const hasStatus = typeof error === 'object' && error !== null && 'status' in error;
  const status = hasStatus && typeof error.status === 'number' ? error.status : undefined;
  return status;
}

function toProblem(error: unknown): HttpProblem {
  if (error instanceof HttpProblem) return error;

  const status = statusOf(error);
  if (status === 413) return payloadTooLarge();
  if (status !== undefined && status >= 400 && status < 500) return invalidRequest();
  return internalError();
}

export const answerNotFound: RequestHandler = () => {
  throw notFound();
};

/** Answers with RFC 9457 problem details. The real error only goes to the log. */
export function answerErrors(logger: ErrorLogger): ErrorRequestHandler {
  return (error, _req, res, next) => {
    const requestId: string = res.locals.requestId;
    const problem = toProblem(error);
    if (problem.status >= 500) logger.error({ err: error, requestId }, 'request failed');
    if (res.headersSent) {
      next(error);
      return;
    }

    const body: z.infer<typeof problemSchema> = {
      type: 'about:blank',
      title: problem.title,
      status: problem.status,
      code: problem.code,
      instance: `urn:uuid:${requestId}`,
    };
    res.status(problem.status).type('application/problem+json').send(JSON.stringify(body));
  };
}
