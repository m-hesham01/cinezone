import { addRoute, defineRoute, HttpProblem } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { ConfirmEmail } from '../application/confirm-email';
import type { RegisterUser } from '../application/register-user';
import {
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
  MAX_TOKEN_LENGTH,
  MIN_PASSWORD_LENGTH,
} from './limits';
import { refreshTokenIn, sendTokens, tokens, type TokenLifetimes } from './tokens';

/** The same for a used, expired or made-up link, so nobody learns which links exist. */
const linkNotValid = () =>
  new HttpProblem(400, 'LINK_NOT_VALID', 'This link has expired or was already used.');

/** Only someone who holds the link gets to see this. */
const wrongPassword = () =>
  new HttpProblem(400, 'WRONG_PASSWORD', 'That isn’t the password this account was made with.');

const message = z.object({ message: z.string() });

const register = defineRoute({
  method: 'post',
  path: '/auth/register',
  group: 'Accounts',
  summary: 'Create an account',
  body: {
    email: z.email().max(MAX_EMAIL_LENGTH).meta({ example: 'layla@example.com' }),
    password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
  },
  answers: {
    202: {
      description: 'Always the same, whether or not the email has an account. The rest is emailed.',
      body: message,
    },
  },
});

const confirm = defineRoute({
  method: 'post',
  path: '/auth/confirm-email',
  group: 'Accounts',
  summary: 'Confirm an email with the token from its link, and sign in',
  body: {
    token: z.string().min(1).max(MAX_TOKEN_LENGTH),
    password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
    refreshTokenIn,
  },
  answers: {
    200: { description: 'The email is confirmed and its owner signed in.', body: tokens },
  },
  problems: [linkNotValid(), wrongPassword()],
});

/** What the API docs are made from. */
export const AUTH_ROUTES = [register, confirm];

export interface AuthUseCases {
  registerUser: RegisterUser;
  confirmEmail: ConfirmEmail;
  lifetimes: TokenLifetimes;
}

export function createAuthRoutes({ registerUser, confirmEmail, lifetimes }: AuthUseCases): Router {
  const routes = Router();

  addRoute(routes, register, async (body, res) => {
    await registerUser.execute({ ...body, correlationId: res.locals.requestId });
    res.status(202).json({ message: 'Check your email to finish signing up' });
  });

  addRoute(routes, confirm, async ({ token, password, refreshTokenIn: place }, res) => {
    const correlationId: string = res.locals.requestId;
    const result = await confirmEmail.execute({ token, password, correlationId });
    if (result === 'link-not-valid') throw linkNotValid();
    if (result === 'wrong-password') throw wrongPassword();
    sendTokens(res, result, place, lifetimes);
  });

  return routes;
}
