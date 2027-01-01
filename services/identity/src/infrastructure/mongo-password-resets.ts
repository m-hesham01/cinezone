import type { OutgoingEvent } from '@cinezone/contracts';
import { Outbox, type OutboxDocument } from '@cinezone/messaging';
import type { Collection, Connection } from 'mongoose';
import type { ResetCodeStore } from '../application/request-password-reset';
import type { PasswordResetStore } from '../application/reset-password';
import type { EmailedCode } from '../domain/user';
import type { MongoSessionStore } from './mongo-session-store';
import { toUser, type UserDocument } from './mongo-user-store';

/** Works on the accounts of MongoUserStore, which creates the collection and its indexes. */
export class MongoPasswordResets implements ResetCodeStore, PasswordResetStore {
  private readonly users: Collection<UserDocument>;
  private readonly outbox: Outbox;

  constructor(
    private readonly connection: Connection,
    private readonly sessions: MongoSessionStore,
  ) {
    this.users = connection.collection<UserDocument>('users');
    this.outbox = new Outbox(connection.collection<OutboxDocument>('outbox'));
  }

  async saveResetCode(userId: string, next: EmailedCode, event: OutgoingEvent): Promise<void> {
    await this.connection.transaction(async (session) => {
      await this.users.updateOne({ _id: userId }, { $set: { passwordReset: next } }, { session });
      await this.outbox.add([event], session);
    });
  }

  async takeResetAttempt(email: string, now: Date) {
    const waiting = {
      email,
      'passwordReset.attemptsLeft': { $gt: 0 },
      'passwordReset.expiresAt': { $gt: now },
    };
    const oneLess = { $inc: { 'passwordReset.attemptsLeft': -1 } };
    const document = await this.users.findOneAndUpdate(waiting, oneLess, {
      returnDocument: 'after',
    });
    if (!document?.passwordReset) return null;

    return { user: toUser(document), reset: document.passwordReset };
  }

  async changePassword(change: Parameters<PasswordResetStore['changePassword']>[0]) {
    const { userId, codeHash, passwordHash, event } = change;
    const isChanged = await this.connection.transaction(async (session) => {
      const { modifiedCount } = await this.users.updateOne(
        { _id: userId, 'passwordReset.codeHash': codeHash },
        { $set: { passwordHash, passwordReset: null } },
        { session },
      );
      if (modifiedCount === 0) return false;

      await this.sessions.endAll(userId, session);
      await this.outbox.add([event], session);
      return true;
    });
    return isChanged;
  }
}
