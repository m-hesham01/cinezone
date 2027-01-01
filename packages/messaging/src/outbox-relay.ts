import type { OutgoingEvent } from '@cinezone/contracts';
import type { mongo } from 'mongoose';
import type { OutboxDocument } from './outbox';

export interface EventPublisher {
  /** Resolves only once the broker has stored every event, in the order given. */
  publish(events: readonly OutgoingEvent[]): Promise<void>;
}

export interface RelayLogger {
  error(details: object, message: string): void;
}

interface OutboxRelayOptions {
  collection: mongo.Collection<OutboxDocument>;
  publisher: EventPublisher;
  logger: RelayLogger;
  pollMs: number;
  batchSize: number;
}

/**
 * Moves events from the outbox to the broker, oldest first, and deletes each one once it is stored.
 * A crash in between publishes an event twice, never zero times, so consumers must ignore repeats.
 * Several relays can run at once; see docs/adr/0003-transactional-outbox.md.
 */
export class OutboxRelay {
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();
  private isStopped = true;

  constructor(private readonly options: OutboxRelayOptions) {}

  start(): void {
    if (!this.isStopped) return;
    this.isStopped = false;
    this.scheduleNext(0);
  }

  /** Waits for the batch being sent, so nothing is cut off. */
  async stop(): Promise<void> {
    this.isStopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  /** Publishes one batch and returns how many events it held. */
  async publishBatch(): Promise<number> {
    const { collection, publisher, batchSize } = this.options;
    const oldestFirst = { createdAt: 1, _id: 1 } as const;
    const batch = await collection.find().sort(oldestFirst).limit(batchSize).toArray();
    if (batch.length === 0) return 0;

    await publisher.publish(batch);
    const ids = batch.map(({ _id }) => _id);
    await collection.deleteMany({ _id: { $in: ids } });
    return batch.length;
  }

  private scheduleNext(delayMs: number): void {
    if (this.isStopped) return;
    this.timer = setTimeout(() => {
      this.running = this.runOnce();
    }, delayMs);
  }

  private async runOnce(): Promise<void> {
    const { batchSize, logger, pollMs } = this.options;
    let publishedCount = 0;
    try {
      publishedCount = await this.publishBatch();
    } catch (error) {
      logger.error({ err: error }, 'outbox batch failed and will be retried');
    }
    const hasMore = publishedCount === batchSize;
    this.scheduleNext(hasMore ? 0 : pollMs);
  }
}
