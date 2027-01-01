import type { OutgoingEvent } from '@cinezone/contracts';
import { Outbox, type OutboxDocument } from '@cinezone/messaging';
import { Schema, type Connection, type Model } from 'mongoose';
import type { SessionStore } from '../application/sign-in';
import type { RefreshToken } from '../domain/refresh-token';

type RefreshTokenDocument = Omit<RefreshToken, 'tokenHash'> & { _id: string };

const refreshTokenSchema = new Schema<RefreshTokenDocument>({
  _id: { type: String, required: true },
  sessionId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  // MongoDB deletes each token by itself once it has expired.
  expiresAt: { type: Date, required: true, expires: 0 },
  usedAt: { type: Date, default: null },
});

export class MongoSessionStore implements SessionStore {
  private readonly tokens: Model<RefreshTokenDocument>;
  private readonly outbox: Outbox;

  constructor(private readonly connection: Connection) {
    this.tokens = connection.model('RefreshToken', refreshTokenSchema, 'refresh_tokens');
    this.outbox = new Outbox(connection.collection<OutboxDocument>('outbox'));
  }

  /** Creates the indexes and the collection, which a transaction can't always do itself. */
  async prepare(): Promise<void> {
    await this.tokens.init();
  }

  async start({ tokenHash, ...token }: RefreshToken, event: OutgoingEvent): Promise<void> {
    await this.connection.transaction(async (session) => {
      await this.tokens.create([{ _id: tokenHash, ...token }], { session });
      await this.outbox.add([event], session);
    });
  }
}
