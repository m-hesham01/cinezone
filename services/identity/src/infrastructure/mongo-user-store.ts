import type { OutgoingEvent } from '@cinezone/contracts';
import { Outbox, type OutboxDocument } from '@cinezone/messaging';
import { Schema, type Connection, type Model, type QueryFilter } from 'mongoose';
import type { ConfirmationStore } from '../application/confirm-email';
import type { UserStore } from '../application/register-user';
import type { UserFinder } from '../application/refresh-session';
import type { CodeStore } from '../application/send-new-code';
import type { AccountFinder } from '../application/sign-in';
import type { EmailedCode, User } from '../domain/user';

export type UserDocument = Omit<User, 'id'> & {
  _id: string;
  /** The code that allows a new password, while one is waiting. */
  passwordReset?: EmailedCode | null;
};

const codeSchema = new Schema<EmailedCode>(
  { codeHash: String, attemptsLeft: Number, expiresAt: Date },
  { _id: false },
);

const userSchema = new Schema<UserDocument>({
  _id: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, required: true, enum: ['moviegoer', 'admin', 'usher'] },
  emailConfirmation: { type: codeSchema, default: null },
  passwordReset: { type: codeSchema, default: null },
  createdAt: { type: Date, required: true },
});

/** Whether a sign-up may set the password: nobody has the email yet, or nobody confirmed it. */
const IS_UNCLAIMED = {
  $or: [
    { $eq: [{ $type: '$_id' }, 'missing'] },
    { $eq: [{ $type: '$emailConfirmation' }, 'object'] },
  ],
};

type Ports = UserStore & ConfirmationStore & CodeStore & AccountFinder & UserFinder;

/** The code for a new password stays behind: only MongoPasswordResets needs it. */
export function toUser(document: UserDocument): User {
  const { _id: id, email, passwordHash, role, emailConfirmation, createdAt } = document;
  return { id, email, passwordHash, role, emailConfirmation, createdAt };
}

export class MongoUserStore implements Ports {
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

  async saveRegistration(
    user: User,
    eventsFor: (account: User) => readonly OutgoingEvent[],
  ): Promise<User> {
    // $literal, because a password hash starts with a $, which would read as a field name.
    const ifNew = (field: string, value: unknown) => ({ $ifNull: [field, { $literal: value }] });
    const ifUnclaimed = (field: string, value: unknown) => ({
      $cond: [IS_UNCLAIMED, { $literal: value }, field],
    });
    const fields = {
      _id: ifNew('$_id', user.id),
      role: ifNew('$role', user.role),
      createdAt: ifNew('$createdAt', user.createdAt),
      passwordHash: ifUnclaimed('$passwordHash', user.passwordHash),
      emailConfirmation: ifUnclaimed('$emailConfirmation', user.emailConfirmation),
    };

    const account = await this.connection.transaction(async (session) => {
      const saved = await this.users.collection.findOneAndUpdate(
        { email: user.email },
        [{ $set: fields }],
        { upsert: true, returnDocument: 'after', session },
      );
      if (!saved) throw new Error('The registration was not saved');

      const { _id, ...rest } = saved as unknown as UserDocument;
      const current = { id: _id, ...rest };
      if (current.emailConfirmation) await this.outbox.add(eventsFor(current), session);
      return current;
    });
    return account;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.findOne({ email });
    return user;
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.findOne({ _id: id });
    return user;
  }

  private async findOne(filter: QueryFilter<UserDocument>): Promise<User | null> {
    const document = await this.users.findOne(filter).lean();
    if (!document) return null;

    const user = toUser(document);
    return user;
  }

  async takeAttempt(email: string, now: Date) {
    const waiting = {
      email,
      'emailConfirmation.attemptsLeft': { $gt: 0 },
      'emailConfirmation.expiresAt': { $gt: now },
    };
    const oneLess = { $inc: { 'emailConfirmation.attemptsLeft': -1 } };
    const document = await this.users
      .findOneAndUpdate(waiting, oneLess, { returnDocument: 'after' })
      .lean();
    if (!document?.emailConfirmation) return null;

    const { _id, emailConfirmation, ...account } = document;
    return { id: _id, emailConfirmation, ...account };
  }

  async confirmEmail(userId: string, codeHash: string): Promise<boolean> {
    const { modifiedCount } = await this.users.updateOne(
      { _id: userId, 'emailConfirmation.codeHash': codeHash },
      { $set: { emailConfirmation: null } },
    );
    const isConfirmed = modifiedCount === 1;
    return isConfirmed;
  }

  async replaceCode(...[user, next, event]: Parameters<CodeStore['replaceCode']>) {
    const { codeHash } = user.emailConfirmation;
    await this.connection.transaction(async (session) => {
      const { modifiedCount } = await this.users.updateOne(
        { _id: user.id, 'emailConfirmation.codeHash': codeHash },
        { $set: { emailConfirmation: next } },
        { session },
      );
      // Signing up again may have sent a newer code already, and then that one counts.
      if (modifiedCount === 1) await this.outbox.add([event], session);
    });
  }
}
