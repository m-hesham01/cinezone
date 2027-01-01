import { addRoute, defineRoute, HttpProblem } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { RefreshSession } from '../application/refresh-session';
import type { SignIn } from '../application/sign-in';
import type { SignOut } from '../application/sign-out';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, MAX_TOKEN_LENGTH } from './limits';
import { clearRefreshCookie, readRefreshCookie } from './refresh-cookie';
import { refreshTokenIn, sendTokens, tokens, type TokenLifetimes } from './tokens';

/** The same whatever was wrong, so nobody learns which emails have an account. */
const signInFailed = () => new HttpProblem(400, 'SIGN_IN_FAILED', 'Email or password is incorrect');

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
  },
  answers: {
    200: {
      description: 'Signed in. Send the access token as a Bearer token until it expires.',
      body: tokens,
    },
  },
  problems: [signInFailed()],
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
    const signedIn = await signIn.execute({ ...credentials, correlationId });
    if (!signedIn) throw signInFailed();
    sendTokens(res, signedIn, place, lifetimes);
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
