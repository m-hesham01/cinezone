import { addRoute, defineRoute, HttpProblem } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { RefreshSession } from '../application/refresh-session';
import type { SignIn, SignInRefusal } from '../application/sign-in';
import type { SignOut } from '../application/sign-out';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, MAX_TOKEN_LENGTH } from './limits';
import { tooManyCodes } from './problems';
import { clearRefreshCookie, readRefreshCookie } from './refresh-cookie';
import { keepSignedIn, refreshTokenIn, sendTokens, tokens, type TokenLifetimes } from './tokens';

const noAccount = () =>
  new HttpProblem(400, 'NO_ACCOUNT', 'There is no account with this email yet. Sign up first.');

const wrongPassword = () => new HttpProblem(400, 'WRONG_PASSWORD', 'Invalid email or password');

const emailNotConfirmed = () =>
  new HttpProblem(400, 'EMAIL_NOT_CONFIRMED', 'Confirm your email first. We’ve sent a new code.');

const REFUSALS: Record<SignInRefusal, () => HttpProblem> = {
  'no-account': noAccount,
  'wrong-password': wrongPassword,
  'code-sent': emailNotConfirmed,
  'too-many-codes': tooManyCodes,
};

/** The same for a used, expired or made-up token. */
const sessionEnded = () => new HttpProblem(401, 'SESSION_ENDED', 'Please sign in again.');

const presentedToken = {
  refreshToken: z.string().min(1).max(MAX_TOKEN_LENGTH).optional().meta({
    description: 'Only for phones. Browsers send their cookie by themselves.',
  }),
};

const login = defineRoute({
  method: 'post',
  path: '/auth/login',
  group: 'Accounts',
  summary: 'Sign in',
  body: {
    email: z.email().max(MAX_EMAIL_LENGTH).meta({ example: 'layla@example.com' }),
    password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
    refreshTokenIn,
    keepSignedIn,
  },
  answers: {
    200: {
      description: 'Signed in. Send the access token as a Bearer token until it expires.',
      body: tokens,
    },
  },
  problems: [noAccount(), wrongPassword(), emailNotConfirmed(), tooManyCodes()],
});

const refresh = defineRoute({
  method: 'post',
  path: '/auth/refresh',
  group: 'Accounts',
  summary: 'Get a new access token',
  body: presentedToken,
  answers: {
    200: {
      description: 'New tokens. The old refresh token is used up: presenting it again signs out.',
      body: tokens,
    },
  },
  problems: [sessionEnded()],
});

const logout = defineRoute({
  method: 'post',
  path: '/auth/logout',
  group: 'Accounts',
  summary: 'Sign out on this device',
  body: presentedToken,
  answers: {
    200: {
      description: 'Always the same, even if the session had already ended.',
      body: z.object({ message: z.string() }),
    },
  },
});

/** What the API docs are made from. */
export const SESSION_ROUTES = [login, refresh, logout];

export interface SessionDependencies {
  signIn: SignIn;
  refreshSession: RefreshSession;
  signOut: SignOut;
  lifetimes: TokenLifetimes;
}

export function createSessionRoutes(dependencies: SessionDependencies): Router {
  const { signIn, refreshSession, signOut, lifetimes } = dependencies;
  const routes = Router();

  addRoute(routes, login, async ({ refreshTokenIn: place, ...credentials }, res) => {
    const correlationId: string = res.locals.requestId;
    const result = await signIn.execute({ ...credentials, correlationId });
    if (typeof result === 'string') throw REFUSALS[result]();
    sendTokens(res, result, place, lifetimes);
  });

  addRoute(routes, refresh, async (body, res) => {
    const correlationId: string = res.locals.requestId;
    const refreshToken = body.refreshToken ?? readRefreshCookie(res);
    const refreshed = refreshToken
      ? await refreshSession.execute({ refreshToken, correlationId })
      : null;
    if (!refreshed) {
      clearRefreshCookie(res);
      throw sessionEnded();
    }
    // Answered the way it was asked, so a browser's token never reaches its scripts.
    sendTokens(res, refreshed, body.refreshToken ? 'body' : 'cookie', lifetimes);
  });

  addRoute(routes, logout, async (body, res) => {
    const refreshToken = body.refreshToken ?? readRefreshCookie(res);
    if (refreshToken) await signOut.execute(refreshToken);
    clearRefreshCookie(res);
    res.json({ message: 'You are signed out' });
  });

  return routes;
}
