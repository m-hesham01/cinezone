import type { ServiceAnswer, ServiceCall, ServiceClient } from '../application/service-client';

export class HttpServiceClient implements ServiceClient {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {}

  /** Sends only what is listed here, so headers a client made up never get past the gateway. */
  async send({ method, path, body, requestId }: ServiceCall): Promise<ServiceAnswer> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Request-Id': requestId },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const contentType = response.headers.get('content-type') ?? 'application/json';
    const answer = { status: response.status, contentType, body: await response.text() };
    return answer;
  }
}
