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
  CONFIRMATION_CODE_MINUTES: z.coerce.number().positive().default(10),
  /** Wrong attempts before a code stops working and a new one is sent. */
  CONFIRMATION_CODE_ATTEMPTS: z.coerce.number().int().positive().default(5),
  CONFIRMATION_CODES_PER_HOUR: z.coerce.number().int().positive().default(5),
  /** Signs access tokens. Servers must set it; without it a temporary key is made. */
  ACCESS_TOKEN_KEY: z.string().optional(),
  ACCESS_TOKEN_SECONDS: z.coerce.number().int().positive().default(900),
  /** Without "Keep me signed in", how long a session lasts unused. With it, there is no limit. */
  FORGOTTEN_SESSION_DAYS: z.coerce.number().positive().default(1),
  USED_TOKEN_DAYS: z.coerce.number().positive().default(30),
  REMEMBERED_COOKIE_DAYS: z.coerce.number().positive().max(400).default(400),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
