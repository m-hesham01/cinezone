import { Schema, type Connection, type Model } from 'mongoose';
import type { CodeLimiter } from '../application/confirmation-codes';

const WINDOW_MS = 3_600_000;

interface CodeCount {
  /** The email. Gone within about an hour, so it isn't kept for long. */
  _id: string;
  count: number;
  expiresAt: Date;
}

const codeCountSchema = new Schema<CodeCount>({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

/** Kept apart from the accounts, so signing up again doesn't start the count over. */
export class MongoCodeLimiter implements CodeLimiter {
  private readonly counts: Model<CodeCount>;

  constructor(
    connection: Connection,
    private readonly codesPerHour: number,
  ) {
    this.counts = connection.model('CodeCount', codeCountSchema, 'code_counts');
  }

  async prepare(): Promise<void> {
    await this.counts.init();
  }

  async take(email: string, now: Date): Promise<boolean> {
    // MongoDB deletes old counts only about once a minute, so this checks for itself.
    const isCurrent = { $gt: ['$expiresAt', now] };
    const windowEnd = new Date(now.getTime() + WINDOW_MS);
    const fields = {
      count: { $cond: [isCurrent, { $add: ['$count', 1] }, 1] },
      expiresAt: { $cond: [isCurrent, '$expiresAt', windowEnd] },
    };
    const counted = await this.counts.collection.findOneAndUpdate(
      { _id: email as never },
      [{ $set: fields }],
      { upsert: true, returnDocument: 'after' },
    );
    const isAllowed = counted !== null && counted.count <= this.codesPerHour;
    return isAllowed;
  }
}
