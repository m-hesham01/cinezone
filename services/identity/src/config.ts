import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4001),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
