import { addRoute, defineRoute, HttpProblem } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { ConfirmEmail } from '../application/confirm-email';
import type { RegisterUser } from '../application/register-user';

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 10;
/** Keeps a huge password from tying up the server while it is hashed. */
const MAX_PASSWORD_LENGTH = 128;

const MAX_TOKEN_LENGTH = 128;

/** The same for a used, expired or made-up link, so nobody learns which links exist. */
const linkNotValid = () =>
  new HttpProblem(400, 'LINK_NOT_VALID', 'This link has expired or was already used.');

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
  summary: 'Confirm an email with the token from its link',
  body: { token: z.string().min(1).max(MAX_TOKEN_LENGTH) },
  answers: { 200: { description: 'The email is confirmed.', body: message } },
  problems: [linkNotValid()],
});

/** What the API docs are made from. */
export const AUTH_ROUTES = [register, confirm];

export interface AuthUseCases {
  registerUser: RegisterUser;
  confirmEmail: ConfirmEmail;
}

export function createAuthRoutes({ registerUser, confirmEmail }: AuthUseCases): Router {
  const routes = Router();

  addRoute(routes, register, async (body, res) => {
    await registerUser.execute({ ...body, correlationId: res.locals.requestId });
    res.status(202).json({ message: 'Check your email to finish signing up' });
  });

  addRoute(routes, confirm, async ({ token }, res) => {
    const isConfirmed = await confirmEmail.execute(token);
    if (!isConfirmed) throw linkNotValid();
    res.json({ message: 'Your email is confirmed' });
  });

  return routes;
}
