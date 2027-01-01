import { hashToken } from '../domain/one-time-token';

export interface SessionEnder {
  /** Ends the session this token belongs to. Does nothing for an unknown one. */
  end(tokenHash: string): Promise<void>;
}

export class SignOut {
  constructor(private readonly sessions: SessionEnder) {}

  /** Other devices stay signed in, because each sign-in is a session of its own. */
  async execute(refreshToken: string): Promise<void> {
    await this.sessions.end(hashToken(refreshToken));
  }
}
