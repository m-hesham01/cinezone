import type { OutgoingEvent } from '@cinezone/contracts';
import { Outbox, type OutboxDocument } from '@cinezone/messaging';
import { Schema, type ClientSession, type Connection, type Model } from 'mongoose';
import type { SwappedSession, TokenSwapper } from '../application/refresh-session';
import type { SessionEnder } from '../application/sign-out';
import type { SessionStore } from '../application/start-session';
import type { RefreshToken } from '../domain/refresh-token';

type RefreshTokenDocument = Omit<RefreshToken, 'tokenHash'> & { _id: string };

const refreshTokenSchema = new Schema<RefreshTokenDocument>({
  _id: { type: String, required: true },
  sessionId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  isRemembered: { type: Boolean, default: false },
  // MongoDB deletes each token by itself once it has expired, and leaves those without a date.
  expiresAt: { type: Date, default: null, expires: 0 },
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

  async swap(swap: Parameters<TokenSwapper['swap']>[0]): Promise<SwappedSession | null> {
    const { presentedHash, nextHash: _id, findExpiry, keepUsedUntil, reuseEvent } = swap;
    const now = new Date();
    const swappedSession = await this.connection.transaction(async (session) => {
      // One step, so of two uses at the same moment only one finds the token unused.
      const unused = { _id: presentedHash, usedAt: null, expiresAt: { $not: { $lte: now } } };
      const used = { usedAt: now, expiresAt: keepUsedUntil };
      const swapped = await this.tokens.findOneAndUpdate(unused, used, { session });
      if (swapped) {
        const { sessionId, userId, isRemembered } = swapped;
        const next = { _id, sessionId, userId, isRemembered, expiresAt: findExpiry(isRemembered) };
        await this.tokens.create([next], { session });
        return { userId, isRemembered };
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
    return swappedSession;
  }

  async end(tokenHash: string): Promise<void> {
    const token = await this.tokens.findById(tokenHash);
    if (token) await this.tokens.deleteMany({ sessionId: token.sessionId });
  }

  /** Signs someone out everywhere, as part of a larger change. */
  async endAll(userId: string, session: ClientSession): Promise<void> {
    await this.tokens.deleteMany({ userId }, { session });
  }
}
