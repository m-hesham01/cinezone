import { HttpProblem, readRequest } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { ConfirmEmail } from '../application/confirm-email';
import type { RegisterUser } from '../application/register-user';

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 10;
/** Keeps a huge password from tying up the server while it is hashed. */
const MAX_PASSWORD_LENGTH = 128;

const registration = {
  email: z.email().max(MAX_EMAIL_LENGTH),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
};

const MAX_TOKEN_LENGTH = 128;
const confirmation = { token: z.string().min(1).max(MAX_TOKEN_LENGTH) };

/** The same for a used, expired or made-up link, so nobody learns which links exist. */
const linkNotValid = () =>
  new HttpProblem(400, 'LINK_NOT_VALID', 'This link has expired or was already used.');

export interface AuthUseCases {
  registerUser: RegisterUser;
  confirmEmail: ConfirmEmail;
}

export function createAuthRoutes({ registerUser, confirmEmail }: AuthUseCases): Router {
  const routes = Router();

  routes.post('/auth/register', async (req, res) => {
    const { body } = readRequest(req, { body: registration });
    await registerUser.execute({ ...body, correlationId: res.locals.requestId });
    res.status(202).json({ message: 'Check your email to finish signing up' });
  });

  routes.post('/auth/confirm-email', async (req, res) => {
    const { body } = readRequest(req, { body: confirmation });
    const isConfirmed = await confirmEmail.execute(body.token);
    if (!isConfirmed) throw linkNotValid();
    res.json({ message: 'Your email is confirmed' });
  });

  return routes;
}
