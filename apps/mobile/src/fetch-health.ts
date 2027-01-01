import { z } from 'zod';

const healthSchema = z.object({ status: z.enum(['ok', 'degraded']) });

export type Health = z.infer<typeof healthSchema>;

/** The gateway sends 503 with a normal body when it is degraded, so the status code isn't checked. */
export async function fetchHealth(apiUrl: string, signal?: AbortSignal): Promise<Health> {
  const response = await fetch(`${apiUrl}/api/v1/health`, { signal });
  const body: unknown = await response.json();
  const health = healthSchema.parse(body);
  return health;
}
