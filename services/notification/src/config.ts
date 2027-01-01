import { z } from 'zod';

const positiveInt = z.coerce.number().int().positive();

const configSchema = z.object({
  PORT: positiveInt.default(4004),
  MONGO_URL: z.string().default('mongodb://127.0.0.1:27017/notification?directConnection=true'),
  /** Less than the gateway waits, so it hears that something is wrong and not nothing. */
  HEALTH_TIMEOUT_MS: positiveInt.default(1000),
  KAFKA_BROKERS: z
    .string()
    .default('127.0.0.1:9092')
    .transform((brokers) => brokers.split(',')),
  KAFKA_DELIVERY_TIMEOUT_MS: positiveInt.default(10_000),
  KAFKA_TOPIC_REFRESH_MS: positiveInt.default(10_000),
  /** With the delay doubling each time, five attempts take about 8 seconds. */
  RETRY_ATTEMPTS: positiveInt.default(5),
  RETRY_FIRST_DELAY_MS: positiveInt.default(500),
  SMTP_HOST: z.string().default('127.0.0.1'),
  SMTP_PORT: positiveInt.default(1025),
  SMTP_TIMEOUT_MS: positiveInt.default(5000),
  EMAIL_FROM: z.string().default('CineZone <no-reply@cinezone.example>'),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const config = configSchema.parse(env);
  return config;
}
