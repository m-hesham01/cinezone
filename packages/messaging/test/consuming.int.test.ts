import { randomUUID } from 'node:crypto';
import {
  AccountEmailRequested,
  AuditRecorded,
  createEvent,
  type EventEnvelope,
} from '@cinezone/contracts';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import type mongoose from 'mongoose';
import {
  EventProcessor,
  KafkaEventConsumer,
  KafkaEventPublisher,
  onEvent,
  ProcessedEvents,
} from '../src';
import { startKafka, startMongo, waitUntil } from '@cinezone/testing';

const DEAD_LETTER_TOPIC = `${AuditRecorded.topic}.dead`;
const GROUP = 'notification-audit';

let mongo: Awaited<ReturnType<typeof startMongo>>;
let kafka: Awaited<ReturnType<typeof startKafka>>;
let connection: mongoose.Connection;
let publisher: KafkaEventPublisher;
let consumer: KafkaEventConsumer;
let rawProducer: KafkaJS.Producer;

const logger = { error: jest.fn() };
/** Runs after the handler has saved its entry, so a failure here has something to undo. */
const afterSaving = jest.fn<Promise<void>, [string]>();
const entries = () => connection.collection<{ summary: string }>('log_entries');
const countEntries = (summary: string) => entries().countDocuments({ summary });

const saveEntry = onEvent(AuditRecorded, async ({ data }, session) => {
  await entries().insertOne({ summary: data.summary }, { session });
  await afterSaving(data.summary);
});

const sendEmail = onEvent(AccountEmailRequested, async () => {
  throw new Error('mail server is down');
});

function newEvent(summary: string) {
  const data = { kind: 'test', summary, actorId: null };
  return createEvent(AuditRecorded, { producer: 'identity', correlationId: randomUUID(), data });
}

async function publish(...events: EventEnvelope[]) {
  const outgoing = events.map((event) => ({ topic: AuditRecorded.topic, key: 'identity', event }));
  await publisher.publish(outgoing);
}

/** Publishes one more event and waits for it, so everything before it has been dealt with. */
async function waitForEarlierEvents() {
  const summary = `marker ${randomUUID()}`;
  await publish(newEvent(summary));
  await waitUntil(async () => (await countEntries(summary)) === 1);
}

beforeAll(async () => {
  [mongo, kafka] = await Promise.all([startMongo(), startKafka()]);
  connection = mongo.connection;
  const brokers = [kafka.broker];
  publisher = new KafkaEventPublisher({ brokers, clientId: 'test', deliveryTimeoutMs: 10_000 });
  rawProducer = new KafkaJS.Kafka({ kafkaJS: { brokers } }).producer();
  const processor = new EventProcessor({
    handlers: [saveEntry, sendEmail],
    processedEvents: new ProcessedEvents(connection, GROUP),
    deadLetters: publisher,
    retry: { maxAttempts: 3, firstDelayMs: 10 },
    logger,
  });
  consumer = new KafkaEventConsumer({ brokers, groupId: GROUP, topicRefreshMs: 500, processor });

  await Promise.all([publisher.connect(), rawProducer.connect()]);
  // Starts before its topic exists, as it does on a new environment.
  await consumer.start();
});

afterAll(async () => {
  await Promise.all([consumer?.stop(), publisher?.disconnect(), rawProducer?.disconnect()]);
  await connection?.close();
  await Promise.all([mongo?.container.stop(), kafka?.container.stop()]);
});

beforeEach(() => jest.clearAllMocks());

it('handles an event once, even when it is delivered twice', async () => {
  const event = newEvent('delivered twice');
  await publish(event, event);
  await waitForEarlierEvents();

  expect(await countEntries('delivered twice')).toBe(1);
});

it('handles an event once when two copies arrive at the same moment', async () => {
  const processedEvents = new ProcessedEvents(connection, 'another-group');
  const eventId = randomUUID();
  const save = () =>
    processedEvents.handleOnce(eventId, async (session) => {
      await entries().insertOne({ summary: 'same moment' }, { session });
    });
  await Promise.all([save(), save(), save()]);

  expect(await countEntries('same moment')).toBe(1);
});

it('retries a failure, and keeps nothing from the failed attempts', async () => {
  afterSaving.mockRejectedValueOnce(new Error('busy')).mockRejectedValueOnce(new Error('busy'));
  await publish(newEvent('works the third time'));
  await waitForEarlierEvents();

  expect(await countEntries('works the third time')).toBe(1);
  expect(logger.error).not.toHaveBeenCalled();
});

it('sets aside what can never work, and carries on with the next event', async () => {
  const failing = newEvent('always fails');
  const invalid = { ...newEvent('invalid'), data: { kind: 'test' } };
  afterSaving.mockImplementation(async (summary) => {
    if (summary === 'always fails') throw new Error('no such user');
  });
  await publish(failing, invalid);
  await rawProducer.send({
    topic: AuditRecorded.topic,
    messages: [{ key: 'x', value: 'not JSON' }],
  });
  await waitForEarlierEvents();

  const deadLetters = await readDeadLetters(3);
  const find = (text: string) => deadLetters.find(({ value }) => value.includes(text));
  expect(JSON.parse(find('always fails')?.value ?? '')).toEqual(failing);
  expect(find('always fails')?.error).toBe('Error: no such user');
  expect(find(invalid.eventId)?.error).toContain('ZodError');
  expect(find('not JSON')?.error).toContain('SyntaxError');
  expect(await countEntries('always fails')).toBe(0);
});

it('removes one-time codes from what it sets aside', async () => {
  const { topic } = AccountEmailRequested;
  const code = '042815';
  const data = { kind: 'confirm-email', userId: randomUUID(), to: 'a@example.com', code } as const;
  const correlationId = randomUUID();
  const event = createEvent(AccountEmailRequested, { producer: 'identity', correlationId, data });
  await publisher.publish([{ topic, key: data.userId, event }]);
  await rawProducer.send({ topic, messages: [{ key: 'x', value: `not JSON ${code}` }] });

  const deadLetters = await readDeadLetters(2, `${topic}.dead`);
  const values = deadLetters.map(({ value }) => value).sort();
  expect(values[0]).toBe('');
  expect(JSON.parse(values[1] ?? '')).toMatchObject({ eventId: event.eventId });
  expect(JSON.stringify(deadLetters)).not.toContain(code);
});

it('gets the event again when it could not be set aside', async () => {
  const setAside = jest.spyOn(publisher, 'publishDeadLetter');
  setAside.mockRejectedValueOnce(new Error('broker is down'));
  await publish({ ...newEvent('set aside later'), data: {} });
  await waitForEarlierEvents();

  expect(setAside).toHaveBeenCalledTimes(2);
  expect(logger.error).toHaveBeenCalledTimes(1);
});

it('ignores events it has no handler for', async () => {
  await publish({ ...newEvent('from the future'), version: 2 });
  await waitForEarlierEvents();

  expect(await countEntries('from the future')).toBe(0);
  expect(logger.error).not.toHaveBeenCalled();
});

async function readDeadLetters(count: number, topic = DEAD_LETTER_TOPIC) {
  const client = new KafkaJS.Kafka({ kafkaJS: { brokers: [kafka.broker] } });
  const reader = client.consumer({
    kafkaJS: { groupId: randomUUID(), fromBeginning: true },
    // The topic may only exist once something is set aside. Without this, the next look is 5 minutes later.
    'topic.metadata.refresh.interval.ms': 500,
  });
  const received: { value: string; error?: string }[] = [];
  await reader.connect();
  await reader.subscribe({ topic });
  await reader.run({
    eachMessage: async ({ message }) => {
      const value = message.value?.toString() ?? '';
      received.push({ value, error: message.headers?.error?.toString() });
    },
  });
  await waitUntil(() => received.length >= count);
  await reader.disconnect();
  return received;
}
