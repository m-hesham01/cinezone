import { randomUUID } from 'node:crypto';
import {
  AccountEmailRequested,
  UserRegistered,
  AuditRecorded,
  createEvent,
  envelopeSchema,
  type OutgoingEvent,
} from '@cinezone/contracts';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import type mongoose from 'mongoose';
import {
  createTopics,
  KafkaEventPublisher,
  Outbox,
  OutboxRelay,
  type OutboxDocument,
} from '../src';
import { startKafka, startMongo, waitUntil } from '@cinezone/testing';

let mongo: Awaited<ReturnType<typeof startMongo>>;
let kafka: Awaited<ReturnType<typeof startKafka>>;
let connection: mongoose.Connection;

const collection = () => connection.collection<OutboxDocument>('outbox');
const logger = { error: jest.fn() };

function newEvent(summary: string): OutgoingEvent {
  const data = { kind: 'test', summary, actorId: null };
  const event = createEvent(AuditRecorded, {
    producer: 'identity',
    correlationId: randomUUID(),
    data,
  });
  return { topic: AuditRecorded.topic, key: 'identity', event };
}

async function save(...summaries: string[]) {
  const outbox = new Outbox(collection());
  await connection.transaction(async (session) => {
    await outbox.add(summaries.map(newEvent), session);
  });
}

/** Stands in for the broker where a test needs to see or break what is sent. */
function createFakePublisher() {
  const sent: string[] = [];
  const publish = jest.fn(async (events: readonly OutgoingEvent[]) => {
    sent.push(...events.map(({ event }) => (event.data as { summary: string }).summary));
  });
  return { publish, sent };
}

function createRelay(
  publisher: ConstructorParameters<typeof OutboxRelay>[0]['publisher'],
  batchSize = 10,
) {
  return new OutboxRelay({ collection: collection(), publisher, logger, pollMs: 20, batchSize });
}

beforeAll(async () => {
  [mongo, kafka] = await Promise.all([startMongo(), startKafka()]);
  connection = mongo.connection;
});

afterAll(async () => {
  await connection?.close();
  await Promise.all([mongo?.container.stop(), kafka?.container.stop()]);
});

beforeEach(async () => {
  jest.clearAllMocks();
  await collection().deleteMany({});
});

describe('outbox', () => {
  it('keeps nothing when the change is rolled back', async () => {
    const outbox = new Outbox(collection());
    const failing = connection.transaction(async (session) => {
      await outbox.add([newEvent('never happened')], session);
      throw new Error('the change failed');
    });

    await expect(failing).rejects.toThrow('the change failed');
    expect(await collection().countDocuments()).toBe(0);
  });

  it('refuses an event outside a transaction', async () => {
    const session = await connection.startSession();
    await expect(new Outbox(collection()).add([newEvent('x')], session)).rejects.toThrow(
      'transaction',
    );
    await session.endSession();
  });
});

describe('relay', () => {
  it('keeps events that could not be published, and sends them in order later', async () => {
    const publisher = createFakePublisher();
    publisher.publish.mockRejectedValueOnce(new Error('broker is down'));
    await save('first', 'second', 'third');

    const relay = createRelay(publisher, 2);
    relay.start();
    await waitUntil(() => publisher.sent.length === 3);
    await relay.stop();

    expect(publisher.sent).toEqual(['first', 'second', 'third']);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(await collection().countDocuments()).toBe(0);
  });

  it('keeps the first copy of each event in order with two relays at once', async () => {
    const publisher = createFakePublisher();
    const summaries = Array.from({ length: 30 }, (_, index) => `event ${index}`);
    await save(...summaries);

    const relays = [createRelay(publisher, 4), createRelay(publisher, 7)];
    relays.forEach((relay) => relay.start());
    await waitUntil(async () => (await collection().countDocuments()) === 0);
    await Promise.all(relays.map((relay) => relay.stop()));

    expect([...new Set(publisher.sent)]).toEqual(summaries);
  });
});

describe('Kafka', () => {
  it('receives each committed event once, in order, in the agreed format', async () => {
    const publisher = new KafkaEventPublisher({
      brokers: [kafka.broker],
      clientId: 'test',
      deliveryTimeoutMs: 10_000,
    });
    await publisher.connect();
    await save('one', 'two', 'three');
    const relay = createRelay(publisher);
    relay.start();
    await waitUntil(async () => (await collection().countDocuments()) === 0);
    await relay.stop();
    await publisher.disconnect();

    const received = await readTopic(AuditRecorded.topic, 3);
    const events = received.map(({ value }) => envelopeSchema.parse(JSON.parse(value)));
    const data = events.map((event) => AuditRecorded.data.parse(event.data));
    expect(data.map(({ summary }) => summary)).toEqual(['one', 'two', 'three']);
    expect(received.map(({ key }) => key)).toEqual(['identity', 'identity', 'identity']);
    expect(received[0]?.correlationId).toBe(events[0]?.correlationId);
  });
});

async function readTopic(topic: string, count: number) {
  const client = new KafkaJS.Kafka({
    kafkaJS: { brokers: [kafka.broker], logLevel: KafkaJS.logLevel.ERROR },
  });
  const consumer = client.consumer({ kafkaJS: { groupId: randomUUID(), fromBeginning: true } });
  const received: { key?: string; value: string; correlationId?: string }[] = [];
  await consumer.connect();
  await consumer.subscribe({ topic });
  await consumer.run({
    eachMessage: async ({ message }) => {
      received.push({
        key: message.key?.toString(),
        value: message.value?.toString() ?? '',
        correlationId: message.headers?.correlationId?.toString(),
      });
    },
  });
  await waitUntil(() => received.length >= count);
  await consumer.disconnect();
  return received;
}

it('creates topics with their own retention, and leaves existing ones alone', async () => {
  await createTopics([kafka.broker], [AccountEmailRequested, UserRegistered]);
  await createTopics([kafka.broker], [AccountEmailRequested]);

  const oneDay = `retention.ms=${24 * 60 * 60 * 1000}`;
  expect(await readTopicSettings(AccountEmailRequested.topic)).toContain(oneDay);
  expect(await readTopicSettings(UserRegistered.topic)).not.toContain('retention.ms');
});

async function readTopicSettings(topic: string) {
  const script = '/opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:29092';
  const command = `${script} --describe --topic ${topic}`;
  const { output, exitCode } = await kafka.container.exec(['sh', '-c', command]);
  expect(exitCode).toBe(0);
  return output;
}
