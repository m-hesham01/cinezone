import { randomUUID } from 'node:crypto';
import { AccountEmailRequested, createEvent } from '@cinezone/contracts';
import { KafkaEventPublisher } from '@cinezone/messaging';
import { startKafka, startMailpit, startMongo, waitUntil } from '@cinezone/testing';
import { loadConfig } from '../src/config';
import { startConsumer } from '../src/consumer';

let mongo: Awaited<ReturnType<typeof startMongo>>;
let kafka: Awaited<ReturnType<typeof startKafka>>;
let mailpit: Awaited<ReturnType<typeof startMailpit>>;
let publisher: KafkaEventPublisher;
let stopConsumer: () => Promise<void>;

beforeAll(async () => {
  [mongo, kafka, mailpit] = await Promise.all([startMongo(), startKafka(), startMailpit()]);
  const config = loadConfig({
    KAFKA_BROKERS: kafka.broker,
    SMTP_HOST: mailpit.host,
    SMTP_PORT: String(mailpit.smtpPort),
  });
  stopConsumer = await startConsumer(config, mongo.connection, { error: jest.fn() });
  const brokers = [kafka.broker];
  publisher = new KafkaEventPublisher({ brokers, clientId: 'test', deliveryTimeoutMs: 10_000 });
  await publisher.connect();
});

afterAll(async () => {
  await Promise.all([stopConsumer?.(), publisher?.disconnect()]);
  await mongo?.connection.close();
  const containers = [mongo, kafka, mailpit];
  await Promise.all(containers.map((started) => started?.container.stop()));
});

function emailEvent(to: string) {
  const link = 'https://cinezone.test/confirm-email#token';
  const data = { kind: 'confirm-email', userId: randomUUID(), to, link } as const;
  const correlationId = randomUUID();
  const event = createEvent(AccountEmailRequested, { producer: 'identity', correlationId, data });
  return { topic: AccountEmailRequested.topic, key: data.userId, event };
}

it('emails the link once, even when the event arrives twice, and keeps no copy of it', async () => {
  const layla = emailEvent('layla@example.com');
  await publisher.publish([layla, layla, emailEvent('omar@example.com')]);
  await waitUntil(async () => (await mailpit.findEmails('omar@example.com')).length === 1);

  const emails = await mailpit.findEmails('layla@example.com');
  expect(emails).toHaveLength(1);
  expect(emails[0]).toMatchObject({ Subject: 'Confirm your email for CineZone' });
  const deliveries = await mongo.connection.collection('deliveries').find().toArray();
  expect(deliveries).toHaveLength(2);
  expect(JSON.stringify(deliveries)).not.toMatch(/token|@example/);
});
