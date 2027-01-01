import type { EventDefinition } from '@cinezone/contracts';
import { KafkaJS } from '@confluentinc/kafka-javascript';

const MS_PER_HOUR = 3_600_000;

/**
 * Creates the topics that don't exist yet. Kafka would also create them on first use, but without
 * their retention, so call this before publishing to or reading from them.
 */
export async function createTopics(
  brokers: string[],
  definitions: readonly EventDefinition[],
): Promise<void> {
  const retentionByTopic = new Map(
    definitions.map(({ topic, retentionHours }) => [topic, retentionHours]),
  );
  const topics = [...retentionByTopic].map(([topic, hours]) => ({
    topic,
    configEntries: hours === undefined ? [] : retention(hours),
  }));

  const kafka = new KafkaJS.Kafka({ kafkaJS: { brokers, logLevel: KafkaJS.logLevel.ERROR } });
  const admin = kafka.admin();
  await admin.connect();
  try {
    await admin.createTopics({ topics });
  } finally {
    await admin.disconnect();
  }
}

/** Kafka only deletes whole, closed segments, so they have to close in time as well. */
function retention(hours: number) {
  const value = String(hours * MS_PER_HOUR);
  const entries = [
    { name: 'retention.ms', value },
    { name: 'segment.ms', value },
  ];
  return entries;
}
