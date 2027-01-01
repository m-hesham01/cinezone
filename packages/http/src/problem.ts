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
