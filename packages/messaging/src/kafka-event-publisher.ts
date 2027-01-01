import type { OutgoingEvent } from '@cinezone/contracts';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import type { DeadLetter, DeadLetterPublisher } from './event-processor';
import type { EventPublisher } from './outbox-relay';

const ALL_REPLICAS = -1;
const DEAD_LETTER_SUFFIX = '.dead';

interface KafkaPublisherOptions {
  brokers: string[];
  clientId: string;
  /** How long to keep trying one event before the relay takes over again. */
  deliveryTimeoutMs: number;
}

export class KafkaEventPublisher implements EventPublisher, DeadLetterPublisher {
  private readonly producer: KafkaJS.Producer;

  constructor({ brokers, clientId, deliveryTimeoutMs }: KafkaPublisherOptions) {
    const kafka = new KafkaJS.Kafka({
      kafkaJS: { brokers, clientId, logLevel: KafkaJS.logLevel.ERROR },
    });
    this.producer = kafka.producer({
      kafkaJS: { idempotent: true, acks: ALL_REPLICAS },
      'message.timeout.ms': deliveryTimeoutMs,
    });
  }

  async connect(): Promise<void> {
    await this.producer.connect();
  }

  async disconnect(): Promise<void> {
    await this.producer.disconnect();
  }

  async publish(events: readonly OutgoingEvent[]): Promise<void> {
    const eventsByTopic = Map.groupBy(events, ({ topic }) => topic);
    const topicMessages = [...eventsByTopic].map(([topic, topicEvents]) => ({
      topic,
      messages: topicEvents.map(({ key, event }) => ({
        key,
        value: JSON.stringify(event),
        headers: { correlationId: event.correlationId },
      })),
    }));
    await this.producer.sendBatch({ topicMessages });
  }

  async publishDeadLetter({ topic, key, value, error }: DeadLetter): Promise<void> {
    const message = { key, value, headers: { error } };
    await this.producer.send({ topic: `${topic}${DEAD_LETTER_SUFFIX}`, messages: [message] });
  }
}
