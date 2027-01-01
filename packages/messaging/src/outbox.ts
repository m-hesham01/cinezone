import type { OutgoingEvent } from '@cinezone/contracts';
import type { mongo } from 'mongoose';

export interface OutboxDocument extends OutgoingEvent {
  _id: mongo.ObjectId;
  createdAt: Date;
}

/** Saves events next to the change that caused them, so either both happen or neither does. */
export class Outbox {
  constructor(private readonly collection: mongo.Collection<OutboxDocument>) {}

  async add(events: readonly OutgoingEvent[], session: mongo.ClientSession): Promise<void> {
    if (!session.inTransaction()) throw new Error('Outbox events must be added in a transaction');

    const createdAt = new Date();
    const documents = events.map((outgoing) => ({ ...outgoing, createdAt }));
    await this.collection.insertMany(documents as OutboxDocument[], { session });
  }
}
