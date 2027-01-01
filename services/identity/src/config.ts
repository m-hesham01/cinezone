import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4001),
  KAFKA_BROKERS: z
    .string()
    .default('127.0.0.1:9092')
    .transform((brokers) => brokers.split(',')),
  /** How long to keep trying one event before the relay starts over. */
  KAFKA_DELIVERY_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  OUTBOX_POLL_MS: z.coerce.number().int().positive().default(500),
  OUTBOX_BATCH_SIZE: z.coerce.number().int().positive().default(100),
  MONGO_URL: z.string().default('mongodb://127.0.0.1:27017/identity?directConnection=true'),
  /** Less than the gateway waits, so it hears that something is wrong and not nothing. */
  HEALTH_TIMEOUT_MS: z.coerce.number().int().positive().default(1000),
  /** Where the app lives, for the links in emails. */
  APP_URL: z.url().default('http://localhost:8081'),
  CONFIRMATION_LINK_HOURS: z.coerce.number().positive().default(24),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
