import { setTimeout as wait } from 'node:timers/promises';
import type { Router } from 'express';

export interface HealthCheck {
  /** Fails when the service can't do its work. */
  check: () => Promise<unknown>;
  /** A check that takes longer than this counts as failed. */
  timeoutMs: number;
}

/** Answers whether the service can do its work, and never why it can't. */
export function addHealthRoute(routes: Router, { check, timeoutMs }: HealthCheck): void {
  let running: Promise<boolean> | undefined;

  // Callers share the check that is running, so they can't pile up while the database hangs.
  const isUp = () => {
    running ??= check()
      .then(
        () => true,
        () => false,
      )
      .finally(() => {
        running = undefined;
      });
    return running;
  };

  routes.get('/health', async (_req, res) => {
    const isInTime = await Promise.race([isUp(), wait(timeoutMs, false, { ref: false })]);
    const status = isInTime ? 'ok' : 'degraded';
    res.status(isInTime ? 200 : 503).json({ status });
  });
}
