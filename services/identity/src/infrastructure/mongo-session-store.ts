import type { OutgoingEvent } from '@cinezone/contracts';
import { Outbox, type OutboxDocument } from '@cinezone/messaging';
import { Schema, type Connection, type Model } from 'mongoose';
import type { TokenSwapper } from '../application/refresh-session';
import type { SessionEnder } from '../application/sign-out';
import type { SessionStore } from '../application/start-session';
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

export class MongoSessionStore implements SessionStore, TokenSwapper, SessionEnder {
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

  async swap({ presentedHash, next, reuseEvent }: Parameters<TokenSwapper['swap']>[0]) {
    const now = new Date();
    const userId = await this.connection.transaction(async (session) => {
      // One step, so of two uses at the same moment only one finds the token unused.
      const unused = { _id: presentedHash, usedAt: null, expiresAt: { $gt: now } };
      const swapped = await this.tokens.findOneAndUpdate(unused, { usedAt: now }, { session });
      if (swapped) {
        const { sessionId, userId: ownerId } = swapped;
        const { tokenHash: _id, expiresAt } = next;
        await this.tokens.create([{ _id, sessionId, userId: ownerId, expiresAt }], { session });
        return ownerId;
      }

      const reused = await this.tokens.findOne(
        { _id: presentedHash, usedAt: { $ne: null } },
        null,
        {
          session,
        },
      );
      if (reused) {
        await this.tokens.deleteMany({ sessionId: reused.sessionId }, { session });
        await this.outbox.add([reuseEvent(reused.userId)], session);
      }
      return null;
    });
    return userId;
  }

  async end(tokenHash: string): Promise<void> {
    const token = await this.tokens.findById(tokenHash);
    if (token) await this.tokens.deleteMany({ sessionId: token.sessionId });
  }
}
