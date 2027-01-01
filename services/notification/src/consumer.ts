import { AccountEmailRequested } from '@cinezone/contracts';
import {
  EventProcessor,
  KafkaEventConsumer,
  KafkaEventPublisher,
  onEvent,
  ProcessedEvents,
} from '@cinezone/messaging';
import type { ErrorLogger } from '@cinezone/http';
import type { Connection } from 'mongoose';
import { Dispatcher } from './application/dispatcher';
import { EmailChannel } from './application/email-channel';
import type { Config } from './config';
import { MongoDeliveryLog } from './infrastructure/mongo-delivery-log';
import { SmtpEmailSender } from './infrastructure/smtp-email-sender';

const GROUP = 'notification';

/** Puts the service together and starts listening. Returns how to stop it. */
export async function startConsumer(config: Config, connection: Connection, logger: ErrorLogger) {
  const brokers = config.KAFKA_BROKERS;
  const emailSender = new SmtpEmailSender({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    from: config.EMAIL_FROM,
    timeoutMs: config.SMTP_TIMEOUT_MS,
  });
  const channels = [new EmailChannel(emailSender)];
  const dispatcher = new Dispatcher(channels, new MongoDeliveryLog(connection));

  const sendAccountEmail = onEvent(AccountEmailRequested, async ({ eventId, data }) => {
    const { userId, to, ...notification } = data;
    await dispatcher.dispatch(eventId, { userId, email: to }, notification);
  });

  const deadLetters = new KafkaEventPublisher({
    brokers,
    clientId: GROUP,
    deliveryTimeoutMs: config.KAFKA_DELIVERY_TIMEOUT_MS,
  });
  const processor = new EventProcessor({
    handlers: [sendAccountEmail],
    processedEvents: new ProcessedEvents(connection, GROUP),
    deadLetters,
    retry: { maxAttempts: config.RETRY_ATTEMPTS, firstDelayMs: config.RETRY_FIRST_DELAY_MS },
    logger,
  });
  const topicRefreshMs = config.KAFKA_TOPIC_REFRESH_MS;
  const consumer = new KafkaEventConsumer({ brokers, groupId: GROUP, topicRefreshMs, processor });

  await deadLetters.connect();
  await consumer.start();
  const stop = async () => {
    await consumer.stop();
    await deadLetters.disconnect();
  };
  return stop;
}
