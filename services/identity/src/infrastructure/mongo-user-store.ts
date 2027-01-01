import type { OutgoingEvent } from '@cinezone/contracts';
import { Outbox, type OutboxDocument } from '@cinezone/messaging';
import { Schema, type Connection, type Model } from 'mongoose';
import type { UserStore } from '../application/register-user';
import type { User } from '../domain/user';

type UserDocument = Omit<User, 'id'> & { _id: string };

const userSchema = new Schema<UserDocument>({
  _id: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, required: true, enum: ['moviegoer', 'admin', 'usher'] },
  emailConfirmation: {
    type: new Schema({ tokenHash: String, expiresAt: Date }, { _id: false }),
    default: null,
  },
  createdAt: { type: Date, required: true },
});

export class MongoUserStore implements UserStore {
  private readonly users: Model<UserDocument>;
  private readonly outbox: Outbox;

  constructor(private readonly connection: Connection) {
    this.users = connection.model('User', userSchema);
    this.outbox = new Outbox(connection.collection<OutboxDocument>('outbox'));
  }

  /** Creates the indexes. Without them two accounts could share an email, so wait for this first. */
  async prepare(): Promise<void> {
    await this.users.init();
  }

  async addUnlessTaken(
    user: User,
    eventsFor: (account: User) => readonly OutgoingEvent[],
  ): Promise<void> {
    const { id, ...fields } = user;
    await this.connection.transaction(async (session) => {
      const { _id, ...saved } = await this.users
        .findOneAndUpdate(
          { email: user.email },
          { $setOnInsert: { _id: id, ...fields } },
          { upsert: true, returnDocument: 'after', session },
        )
        .lean()
        .orFail();
      await this.outbox.add(eventsFor({ id: _id, ...saved }), session);
    });
  }
}
