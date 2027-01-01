import { z } from 'zod';

/** What every error looks like to a caller: RFC 9457 problem details with a stable code. */
export const problemSchema = z.object({
  type: z.literal('about:blank'),
  title: z.string(),
  status: z.int(),
  code: z.string(),
  /** The request ID, to quote when asking for help. */
  instance: z.string(),
});

/** An error the caller may hear about. Its title is public, so keep it generic. */
export class HttpProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly title: string,
  ) {
    super(title);
  }
}

export const invalidRequest = () =>
  new HttpProblem(400, 'INVALID_REQUEST', 'The request is not valid.');

export const notFound = () => new HttpProblem(404, 'NOT_FOUND', 'Not found.');

export const payloadTooLarge = () =>
  new HttpProblem(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.');

export const internalError = () =>
  new HttpProblem(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
