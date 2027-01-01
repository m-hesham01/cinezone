import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  IDENTITY_URL: z.url().default('http://localhost:4001'),
  NOTIFICATION_URL: z.url().default('http://localhost:4004'),
  WEB_ORIGINS: z
    .string()
    .default('http://localhost:8081')
    .transform((origins) => origins.split(',')),
  SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  HEALTH_TIMEOUT_MS: z.coerce.number().int().positive().default(2000),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
