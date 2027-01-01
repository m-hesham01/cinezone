import type { EventEnvelope } from '@cinezone/contracts';
import type { mongo } from 'mongoose';

export interface OutgoingEvent {
  topic: string;
  /** Events with the same key stay in order. */
  key: string;
  event: EventEnvelope;
}

export interface OutboxDocument extends OutgoingEvent {
  _id: mongo.ObjectId;
  createdAt: Date;
}

/** Saves events next to the change that caused them, so either both happen or neither does. */
export class Outbox {
  constructor(private readonly collection: mongo.Collection<OutboxDocument>) {}

  async add(outgoing: OutgoingEvent, session: mongo.ClientSession): Promise<void> {
    if (!session.inTransaction()) throw new Error('Outbox events must be added in a transaction');

    const document = { ...outgoing, createdAt: new Date() };
    await this.collection.insertOne(document as OutboxDocument, { session });
  }
}
