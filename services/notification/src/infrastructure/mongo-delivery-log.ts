import type { Collection, Connection } from 'mongoose';
import type { Delivery, DeliveryLog } from '../application/dispatcher';

interface DeliveryDocument extends Omit<Delivery, 'eventId'> {
  _id: string;
  sentAt: Date;
}

/**
 * Written outside the event's transaction on purpose: if that is rolled back after an email went
 * out, the record stays, so the retry doesn't send it again.
 */
export class MongoDeliveryLog implements DeliveryLog {
  private readonly deliveries: Collection<DeliveryDocument>;

  constructor(connection: Connection) {
    this.deliveries = connection.collection<DeliveryDocument>('deliveries');
  }

  async has(eventId: string, channel: string): Promise<boolean> {
    const delivery = await this.deliveries.findOne({ _id: idOf(eventId, channel) });
    const wasSent = delivery !== null;
    return wasSent;
  }

  async record({ eventId, ...delivery }: Delivery): Promise<void> {
    const _id = idOf(eventId, delivery.channel);
    await this.deliveries.insertOne({ _id, ...delivery, sentAt: new Date() });
  }
}

function idOf(eventId: string, channel: string): string {
  const id = `${eventId}:${channel}`;
  return id;
}
