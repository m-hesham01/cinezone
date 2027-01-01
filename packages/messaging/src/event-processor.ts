import { setTimeout as wait } from 'node:timers/promises';
import { envelopeSchema, type EventDefinition, type EventEnvelope } from '@cinezone/contracts';
import type { mongo } from 'mongoose';
import type { z } from 'zod';
import type { RelayLogger } from './outbox-relay';
import type { ProcessedEvents } from './processed-events';

export interface ReceivedMessage {
  topic: string;
  key: string | null;
  value: string;
}

export interface DeadLetter extends ReceivedMessage {
  error: string;
}

export interface DeadLetterPublisher {
  publishDeadLetter(deadLetter: DeadLetter): Promise<void>;
}

export interface EventHandler {
  definition: EventDefinition;
  handle(event: EventEnvelope, session: mongo.ClientSession): Promise<void>;
}

/** Pairs an event with its handler, which receives data already checked against the schema. */
export function onEvent<Schema extends z.ZodType>(
  definition: EventDefinition<Schema>,
  handle: (event: EventEnvelope<z.output<Schema>>, session: mongo.ClientSession) => Promise<void>,
): EventHandler {
  return {
    definition,
    handle: async (event, session) => {
      const data = definition.data.parse(event.data);
      await handle({ ...event, data }, session);
    },
  };
}

export interface RetryPolicy {
  maxAttempts: number;
  /** Doubles after every failed attempt. */
  firstDelayMs: number;
}

interface EventProcessorOptions {
  handlers: readonly EventHandler[];
  processedEvents: ProcessedEvents;
  deadLetters: DeadLetterPublisher;
  retry: RetryPolicy;
  logger: RelayLogger;
}

/**
 * Handles one message: ignores repeats and events nobody here listens to, retries failures, and sets
 * aside what keeps failing so the events behind it aren't held up.
 */
export class EventProcessor {
  constructor(private readonly options: EventProcessorOptions) {}

  get definitions(): EventDefinition[] {
    const definitions = this.options.handlers.map(({ definition }) => definition);
    return definitions;
  }

  async process(message: ReceivedMessage): Promise<void> {
    try {
      const event = envelopeSchema.parse(parseJson(message.value));
      const handler = this.findHandler(message.topic, event);
      if (handler) await this.handleWithRetries(handler, event);
    } catch (error) {
      await this.setAside(message, error);
    }
  }

  private findHandler(topic: string, event: EventEnvelope): EventHandler | undefined {
    const handler = this.options.handlers.find(
      ({ definition }) =>
        definition.topic === topic &&
        definition.type === event.type &&
        definition.version === event.version,
    );
    return handler;
  }

  private async handleWithRetries(handler: EventHandler, event: EventEnvelope): Promise<void> {
    const { processedEvents, retry } = this.options;
    for (let attempt = 1; ; attempt += 1) {
      try {
        await processedEvents.handleOnce(event.eventId, (session) =>
          handler.handle(event, session),
        );
        return;
      } catch (error) {
        if (attempt >= retry.maxAttempts) throw error;
        await wait(retry.firstDelayMs * 2 ** (attempt - 1));
      }
    }
  }

  /** If this fails too, the error reaches Kafka's client, which delivers the message again. */
  private async setAside(message: ReceivedMessage, cause: unknown): Promise<void> {
    const { deadLetters, logger } = this.options;
    const error = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
    const value = this.withoutSecrets(message);
    await deadLetters.publishDeadLetter({ ...message, value, error });
    logger.error({ err: cause, topic: message.topic }, 'event moved to the dead-letter topic');
  }

  /** Dead letters are kept and read by people, so one-time links must not reach them. */
  private withoutSecrets({ topic, value }: ReceivedMessage): string {
    const onTopic = this.definitions.filter((definition) => definition.topic === topic);
    const secretFields = onTopic.flatMap((definition) => definition.secretFields ?? []);
    if (secretFields.length === 0) return value;

    try {
      const redacted = JSON.stringify(JSON.parse(value), (field, content: unknown) =>
        secretFields.includes(field) ? undefined : content,
      );
      return redacted;
    } catch {
      // What can't be read can't be cleaned, so only the error is kept.
      return '';
    }
  }
}

/** The built-in error quotes the text it couldn't read, which may hold a secret. */
function parseJson(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    throw new SyntaxError('The message is not valid JSON');
  }
}
