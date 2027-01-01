import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4001),
  MONGO_URL: z.string().default('mongodb://127.0.0.1:27017/identity?directConnection=true'),
  /** Where the app lives, for the links in emails. */
  APP_URL: z.url().default('http://localhost:8081'),
  CONFIRMATION_LINK_HOURS: z.coerce.number().positive().default(24),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
