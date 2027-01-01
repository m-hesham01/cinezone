import { z } from 'zod';
import { signInSchema, type Credentials } from './accounts';
import type { Lock } from './lock';
import { send } from './send';

interface TokenStore {
  read(): Promise<string | null>;
  save(token: string): Promise<void>;
  clear(): Promise<void>;
}

export interface SessionPlatform {
  /** Held while a refresh token is used or replaced, because each one works only once. */
  lock: Lock;
  /** Left out in browsers, which keep the token in a cookie. */
  tokenStore?: TokenStore;
}

interface SessionChoice {
  keepSignedIn: boolean;
}

const tokensSchema = z.object({ refreshToken: z.string() });

const SIGN_IN_REFUSALS = {
  NO_ACCOUNT: 'no-account',
  WRONG_PASSWORD: 'wrong-password',
  EMAIL_NOT_CONFIRMED: 'code-sent',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

const CODE_REFUSALS = {
  CODE_NOT_VALID: 'code-not-valid',
  NEW_CODE_SENT: 'new-code-sent',
  SIGN_UP_REPLACED: 'sign-up-replaced',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

const RESET_REFUSALS = {
  CODE_NOT_VALID: 'code-not-valid',
  NEW_CODE_SENT: 'new-code-sent',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

const REFRESH_REFUSALS = { SESSION_ENDED: 'signed-out' } as const;

/** Starts, continues and ends the session on this device. */
export class Sessions {
  private readonly refreshTokenIn: 'body' | 'cookie';

  constructor(
    private readonly apiUrl: string,
    private readonly platform: SessionPlatform,
  ) {
    this.refreshTokenIn = platform.tokenStore ? 'body' : 'cookie';
  }

  async signIn({ keepSignedIn, ...input }: Credentials & SessionChoice) {
    const { refreshTokenIn } = this;
    const body = { ...signInSchema.parse(input), keepSignedIn, refreshTokenIn };
    const refusal = await this.start('login', body, SIGN_IN_REFUSALS);
    const result = refusal ?? 'signed-in';
    return result;
  }

  async confirmEmail(input: Credentials & SessionChoice & { code: string }) {
    const body = { ...input, refreshTokenIn: this.refreshTokenIn };
    const refusal = await this.start('confirm-email', body, CODE_REFUSALS);
    const result = refusal ?? 'signed-in';
    return result;
  }

  /** Ends every session of this account, and starts a new one here. */
  async resetPassword(input: Credentials & { code: string }) {
    const body = { ...input, refreshTokenIn: this.refreshTokenIn };
    const refusal = await this.start('password-reset/confirm', body, RESET_REFUSALS);
    const result = refusal ?? 'signed-in';
    return result;
  }

  /** Picks up the session from last time. Throws when it can't tell, and keeps the token then. */
  async restore(): Promise<'signed-in' | 'signed-out'> {
    const { lock, tokenStore } = this.platform;
    const result = await lock(async () => {
      const refreshToken = await tokenStore?.read();
      if (tokenStore && !refreshToken) return 'signed-out';

      const url = this.urlOf('refresh');
      const body = refreshToken ? { refreshToken } : {};
      const { refusal, answer } = await send({ url, body, refusals: REFRESH_REFUSALS });
      if (refusal) await tokenStore?.clear();
      else await this.keep(answer);
      return refusal ?? 'signed-in';
    });
    return result;
  }

  /** Throws when CineZone can't be reached, because the session would live on without anyone knowing. */
  async signOut(): Promise<void> {
    const { lock, tokenStore } = this.platform;
    await lock(async () => {
      const refreshToken = await tokenStore?.read();
      const body = refreshToken ? { refreshToken } : {};
      await send({ url: this.urlOf('logout'), body, refusals: {} });
      await tokenStore?.clear();
    });
  }

  private async start<Refusal>(path: string, body: object, refusals: Record<string, Refusal>) {
    const result = await this.platform.lock(async () => {
      const { refusal, answer } = await send({ url: this.urlOf(path), body, refusals });
      if (refusal === undefined) await this.keep(answer);
      return refusal;
    });
    return result;
  }

  private async keep(answer: unknown): Promise<void> {
    const { tokenStore } = this.platform;
    if (!tokenStore) return;

    const { refreshToken } = tokensSchema.parse(answer);
    await tokenStore.save(refreshToken);
  }

  private urlOf(path: string): string {
    return `${this.apiUrl}/api/v1/auth/${path}`;
  }
}
