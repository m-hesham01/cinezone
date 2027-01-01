import type { Notification, Recipient } from '../domain/notification';
import type { NotificationChannel } from './dispatcher';
import { renderEmail, type EmailContent } from './render-email';

export interface Email extends EmailContent {
  to: string;
}

/** Port: hands an email to a mail server or provider. */
export interface EmailSender {
  send(email: Email): Promise<void>;
}

export class EmailChannel implements NotificationChannel {
  readonly name = 'email';

  constructor(private readonly sender: EmailSender) {}

  async send({ email }: Recipient, notification: Notification): Promise<void> {
    const content = renderEmail(notification);
    await this.sender.send({ to: email, ...content });
  }
}
