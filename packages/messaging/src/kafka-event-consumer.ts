import { KafkaJS } from '@confluentinc/kafka-javascript';
import type { EventProcessor } from './event-processor';
import { createTopics } from './kafka-topics';

interface KafkaConsumerOptions {
  brokers: string[];
  /** One per service and purpose. Copies of a service share it, and so share the work. */
  groupId: string;
  /** How often to look for topics created since. Kafka's client waits 5 minutes by default. */
  topicRefreshMs: number;
  processor: EventProcessor;
}

/** Feeds messages from Kafka to the processor. A message only counts as read once it is processed. */
export class KafkaEventConsumer {
  private readonly consumer: KafkaJS.Consumer;

  constructor(private readonly options: KafkaConsumerOptions) {
    const { brokers, groupId, topicRefreshMs } = options;
    const kafka = new KafkaJS.Kafka({
      kafkaJS: { brokers, clientId: groupId, logLevel: KafkaJS.logLevel.ERROR },
    });
    // A new group starts from the oldest event, so a new service misses nothing.
    this.consumer = kafka.consumer({
      kafkaJS: { groupId, fromBeginning: true, allowAutoTopicCreation: true },
      'topic.metadata.refresh.interval.ms': topicRefreshMs,
    });
  }

  async start(): Promise<void> {
    const { brokers, processor } = this.options;
    const topics = new Set(processor.definitions.map(({ topic }) => topic));
    await createTopics(brokers, processor.definitions);
    await this.consumer.connect();
    await this.consumer.subscribe({ topics: [...topics] });
    await this.consumer.run({
      eachMessage: async ({ topic, message }) => {
        const key = message.key?.toString() ?? null;
        const value = message.value?.toString() ?? '';
        await processor.process({ topic, key, value });
      },
    });
  }

  async stop(): Promise<void> {
    await this.consumer.disconnect();
  }
}
