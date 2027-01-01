import type { Notification, Recipient } from '../domain/notification';

/** One way to reach people. Adding another means a new class and one more entry in consumer.ts. */
export interface NotificationChannel {
  readonly name: string;
  send(recipient: Recipient, notification: Notification): Promise<void>;
}

export interface Delivery {
  eventId: string;
  channel: string;
  userId: string;
  kind: Notification['kind'];
}

export interface DeliveryLog {
  has(eventId: string, channel: string): Promise<boolean>;
  record(delivery: Delivery): Promise<void>;
}

export class Dispatcher {
  constructor(
    private readonly channels: readonly NotificationChannel[],
    private readonly deliveries: DeliveryLog,
  ) {}

  /** Repeating this for the same event only uses the channels that haven't succeeded yet. */
  async dispatch(eventId: string, recipient: Recipient, notification: Notification): Promise<void> {
    for (const channel of this.channels) {
      const wasSent = await this.deliveries.has(eventId, channel.name);
      if (wasSent) continue;

      await channel.send(recipient, notification);
      await this.deliveries.record({
        eventId,
        channel: channel.name,
        userId: recipient.userId,
        kind: notification.kind,
      });
    }
  }
}
