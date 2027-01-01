import type { ServiceAnswer, ServiceCall, ServiceClient } from '../application/service-client';

/** Everything else a service sends stays behind the gateway. */
const PASSED_ON = ['content-type', 'cache-control', 'set-cookie'];

export class HttpServiceClient implements ServiceClient {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {}

  /** Sends only what is listed here, so headers a client made up never get past the gateway. */
  async send({ method, path, body, requestId, cookie }: ServiceCall): Promise<ServiceAnswer> {
    const requestHeaders = { 'Content-Type': 'application/json', 'X-Request-Id': requestId };
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: cookie ? { ...requestHeaders, Cookie: cookie } : requestHeaders,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const passedOn = [...response.headers].filter(([name]) => PASSED_ON.includes(name));
    const headers = Object.fromEntries(passedOn);
    const answer = { status: response.status, headers, body: await response.text() };
    return answer;
  }
}
