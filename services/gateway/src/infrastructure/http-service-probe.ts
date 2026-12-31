import type { ServiceProbe } from '../application/check-health';

export class HttpServiceProbe implements ServiceProbe {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {}

  async isUp(): Promise<boolean> {
    try {
      const healthUrl = new URL('/health', this.baseUrl);
      const signal = AbortSignal.timeout(this.timeoutMs);
      const response = await fetch(healthUrl, { signal });
      return response.ok;
    } catch {
      return false;
    }
  }
}
