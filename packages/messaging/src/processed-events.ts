import type { Connection, mongo } from 'mongoose';

interface ProcessedEventDocument {
  _id: string;
  processedAt: Date;
}

/** Remembers which events a consumer group has handled, so a repeat does nothing. */
export class ProcessedEvents {
  constructor(
    private readonly connection: Connection,
    private readonly consumerGroup: string,
  ) {}

  /**
   * Runs the work and records the event in one transaction. If the work fails, neither is kept.
   * Two copies handled at the same moment conflict, and MongoDB retries the second one, which then
   * finds the first.
   */
  async handleOnce(
    eventId: string,
    work: (session: mongo.ClientSession) => Promise<void>,
  ): Promise<void> {
    const collection = this.connection.collection<ProcessedEventDocument>('processed_events');
    const _id = `${this.consumerGroup}:${eventId}`;

    await this.connection.transaction(async (session) => {
      const handledBefore = await collection.findOne({ _id }, { session });
      if (handledBefore) return;

      await collection.insertOne({ _id, processedAt: new Date() }, { session });
      await work(session);
    });
  }
}
