import { readRequest } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { RegisterUser } from '../application/register-user';

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 10;
/** Keeps a huge password from tying up the server while it is hashed. */
const MAX_PASSWORD_LENGTH = 128;

const registration = {
  email: z.email().max(MAX_EMAIL_LENGTH),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
};

export function createAuthRoutes(registerUser: RegisterUser): Router {
  const routes = Router();

  routes.post('/auth/register', async (req, res) => {
    const { body } = readRequest(req, { body: registration });
    await registerUser.execute({ ...body, correlationId: res.locals.requestId });
    res.status(202).json({ message: 'Check your email to finish signing up' });
  });

  return routes;
}
