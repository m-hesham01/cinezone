/** Port: asks one service behind the gateway whether it is up. */
export interface ServiceProbe {
  isUp(): Promise<boolean>;
}

export type HealthStatus = 'ok' | 'degraded';

export class CheckHealth {
  constructor(private readonly probes: readonly ServiceProbe[]) {}

  async execute(): Promise<HealthStatus> {
    const results = await Promise.all(this.probes.map((probe) => probe.isUp()));
    const allUp = results.every(Boolean);
    const status = allUp ? 'ok' : 'degraded';
    return status;
  }
}
