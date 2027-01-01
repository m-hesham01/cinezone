import { addRoute, defineRoute, HttpProblem } from '@cinezone/http';
import { Router, type Response } from 'express';
import { z } from 'zod';
import type { SignIn } from '../application/sign-in';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH } from './limits';

const REFRESH_COOKIE = 'refresh_token';
/** Browsers only send the cookie to these addresses, as the gateway names them. */
const REFRESH_COOKIE_PATH = '/api/v1/auth';

/** The same whatever was wrong, so nobody learns which emails have an account. */
const signInFailed = () => new HttpProblem(400, 'SIGN_IN_FAILED', 'Email or password is incorrect');

const login = defineRoute({
  method: 'post',
  path: '/auth/login',
  group: 'Accounts',
  summary: 'Sign in',
  body: {
    email: z.email().max(MAX_EMAIL_LENGTH).meta({ example: 'layla@example.com' }),
    password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
    refreshTokenIn: z.enum(['cookie', 'body']).meta({
      description:
        'Browsers use a cookie that scripts can’t read. Phones keep it in secure storage.',
    }),
  },
  answers: {
    200: {
      description: 'Signed in. Send the access token as a Bearer token until it expires.',
      body: z.object({
        accessToken: z.string(),
        expiresInSeconds: z.int(),
        refreshToken: z.string().optional(),
      }),
    },
  },
  problems: [signInFailed()],
});

/** What the API docs are made from. */
export const SESSION_ROUTES = [login];

export interface SessionDependencies {
  signIn: SignIn;
  accessTokenSeconds: number;
  refreshTokenDays: number;
}

const MS_PER_DAY = 86_400_000;

function setRefreshCookie(res: Response, refreshToken: string, days: number): void {
  res.cookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    maxAge: days * MS_PER_DAY,
  });
}

export function createSessionRoutes(dependencies: SessionDependencies): Router {
  const { signIn, accessTokenSeconds, refreshTokenDays } = dependencies;
  const routes = Router();

  addRoute(routes, login, async ({ refreshTokenIn, ...credentials }, res) => {
    const correlationId: string = res.locals.requestId;
    const signedIn = await signIn.execute({ ...credentials, correlationId });
    if (!signedIn) throw signInFailed();

    const { accessToken, refreshToken } = signedIn;
    const answer = { accessToken, expiresInSeconds: accessTokenSeconds };
    res.set('Cache-Control', 'no-store');
    if (refreshTokenIn === 'body') {
      res.json({ ...answer, refreshToken });
      return;
    }
    setRefreshCookie(res, refreshToken, refreshTokenDays);
    res.json(answer);
  });

  return routes;
}
