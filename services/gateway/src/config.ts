import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  IDENTITY_URL: z.url().default('http://localhost:4001'),
  HEALTH_TIMEOUT_MS: z.coerce.number().int().positive().default(2000),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
