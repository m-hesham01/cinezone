import { randomUUID } from 'node:crypto';
import { z } from 'zod';

export const SERVICES = [
  'gateway',
  'identity',
  'catalog',
  'booking',
  'notification',
  'ingestion',
] as const;

export type ServiceName = (typeof SERVICES)[number];

/** What every event carries around its own data. Unknown fields are ignored, so adding one is safe. */
export const envelopeSchema = z.object({
  eventId: z.uuid(),
  type: z.string().min(1),
  version: z.int().positive(),
  occurredAt: z.iso.datetime(),
  correlationId: z.uuid(),
  producer: z.enum(SERVICES),
  data: z.unknown(),
});

export type EventEnvelope<Data = unknown> = Omit<z.infer<typeof envelopeSchema>, 'data'> & {
  data: Data;
};

/** An event with where it goes. Events with the same key stay in order. */
export interface OutgoingEvent {
  topic: string;
  key: string;
  event: EventEnvelope;
}

export interface EventDefinition<Schema extends z.ZodType = z.ZodType> {
  type: string;
  version: number;
  topic: string;
  data: Schema;
  /** How long Kafka keeps the topic's events, when that should be shorter than its default. */
  retentionHours?: number;
  /** Fields of the data that are removed before a failed event is set aside. */
  secretFields?: readonly string[];
}

export function defineEvent<Schema extends z.ZodType>(
  definition: EventDefinition<Schema>,
): EventDefinition<Schema> {
  return definition;
}

interface NewEvent<Schema extends z.ZodType> {
  producer: ServiceName;
  /** The request ID that led to this event, so it can be traced across services. */
  correlationId: string;
  data: z.input<Schema>;
}

/** Builds a complete event, and throws if its data doesn't match the published schema. */
export function createEvent<Schema extends z.ZodType>(
  definition: EventDefinition<Schema>,
  { producer, correlationId, data }: NewEvent<Schema>,
): EventEnvelope<z.output<Schema>> {
  const event = {
    eventId: randomUUID(),
    type: definition.type,
    version: definition.version,
    occurredAt: new Date().toISOString(),
    correlationId,
    producer,
    data: definition.data.parse(data),
  };
  envelopeSchema.parse(event);
  return event;
}
