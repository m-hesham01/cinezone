import { addRoute, defineRoute, HttpProblem } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { ConfirmEmail, Refusal } from '../application/confirm-email';
import type { RegisterUser } from '../application/register-user';
import { CODE_LENGTH } from '../domain/confirmation-code';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from './limits';
import { tooManyCodes } from './problems';
import { keepSignedIn, refreshTokenIn, sendTokens, tokens, type TokenLifetimes } from './tokens';

const CODE = new RegExp(`^\\d{${CODE_LENGTH}}$`);

const codeNotValid = () =>
  new HttpProblem(400, 'CODE_NOT_VALID', 'That code isn’t right, or has expired.');

const newCodeSent = () =>
  new HttpProblem(400, 'NEW_CODE_SENT', 'Too many wrong attempts. We’ve emailed you a new code.');

/** Only someone who entered the right code gets to see this. */
const signUpReplaced = () =>
  new HttpProblem(400, 'SIGN_UP_REPLACED', 'Someone else signed up with this email since.');

const emailTaken = () =>
  new HttpProblem(409, 'EMAIL_TAKEN', 'This email already has an account. Sign in instead.');

const REFUSALS: Record<Refusal, () => HttpProblem> = {
  'code-not-valid': codeNotValid,
  'new-code-sent': newCodeSent,
  'sign-up-replaced': signUpReplaced,
  'too-many-codes': tooManyCodes,
};

const message = z.object({ message: z.string() });

const register = defineRoute({
  method: 'post',
  path: '/auth/register',
  group: 'Accounts',
  summary: 'Create an account, or get a new code for one that isn’t confirmed',
  body: {
    email: z.email().max(MAX_EMAIL_LENGTH).meta({ example: 'layla@example.com' }),
    password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
  },
  answers: {
    202: {
      description: 'A 6-digit code is on its way to the email.',
      body: message,
    },
  },
  problems: [emailTaken(), tooManyCodes()],
});

const confirm = defineRoute({
  method: 'post',
  path: '/auth/confirm-email',
  group: 'Accounts',
  summary: 'Confirm an email with the code sent to it, and sign in',
  body: {
    email: z.email().max(MAX_EMAIL_LENGTH).meta({ example: 'layla@example.com' }),
    code: z.string().regex(CODE).meta({ example: '042815' }),
    password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
    refreshTokenIn,
    keepSignedIn,
  },
  answers: {
    200: { description: 'The email is confirmed and its owner signed in.', body: tokens },
  },
  problems: [codeNotValid(), newCodeSent(), signUpReplaced(), tooManyCodes()],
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
    const result = await registerUser.execute({ ...body, correlationId: res.locals.requestId });
    if (result === 'email-taken') throw emailTaken();
    if (result === 'too-many-codes') throw tooManyCodes();
    res.status(202).json({ message: 'Check your email to finish signing up' });
  });

  addRoute(routes, confirm, async ({ refreshTokenIn: place, ...confirmation }, res) => {
    const correlationId: string = res.locals.requestId;
    const result = await confirmEmail.execute({ ...confirmation, correlationId });
    if (typeof result === 'string') throw REFUSALS[result]();
    sendTokens(res, result, place, lifetimes);
  });

  return routes;
}
