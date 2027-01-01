import { addRoute, defineRoute, type HttpProblem } from '@cinezone/http';
import { Router } from 'express';
import { z } from 'zod';
import type { RequestPasswordReset } from '../application/request-password-reset';
import type { ResetPassword, ResetRefusal } from '../application/reset-password';
import { code, email, newPassword } from './fields';
import { codeNotValid, newCodeSent, noAccount, tooManyCodes } from './problems';
import { keepSignedIn, refreshTokenIn, sendTokens, tokens, type TokenLifetimes } from './tokens';

const REFUSALS: Record<ResetRefusal, () => HttpProblem> = {
  'code-not-valid': codeNotValid,
  'new-code-sent': newCodeSent,
  'too-many-codes': tooManyCodes,
};

const request = defineRoute({
  method: 'post',
  path: '/auth/password-reset',
  group: 'Accounts',
  summary: 'Get a code to choose a new password',
  body: { email },
  answers: {
    202: {
      description: 'A 6-digit code is on its way to the email.',
      body: z.object({ message: z.string() }),
    },
  },
  problems: [noAccount(), tooManyCodes()],
});

const confirm = defineRoute({
  method: 'post',
  path: '/auth/password-reset/confirm',
  group: 'Accounts',
  summary: 'Choose a new password with the emailed code, and sign in',
  body: { email, code, password: newPassword, refreshTokenIn, keepSignedIn },
  answers: {
    200: { description: 'The password is changed, and every other session is over.', body: tokens },
  },
  problems: [codeNotValid(), newCodeSent(), tooManyCodes()],
});

/** What the API docs are made from. */
export const PASSWORD_ROUTES = [request, confirm];

export interface PasswordUseCases {
  requestReset: RequestPasswordReset;
  resetPassword: ResetPassword;
  lifetimes: TokenLifetimes;
}

export function createPasswordRoutes(useCases: PasswordUseCases): Router {
  const { requestReset, resetPassword, lifetimes } = useCases;
  const routes = Router();

  addRoute(routes, request, async (body, res) => {
    const result = await requestReset.execute({ ...body, correlationId: res.locals.requestId });
    if (result === 'no-account') throw noAccount();
    if (result === 'too-many-codes') throw tooManyCodes();
    res.status(202).json({ message: 'Check your email for a code' });
  });

  addRoute(routes, confirm, async ({ refreshTokenIn: place, ...reset }, res) => {
    const correlationId: string = res.locals.requestId;
    const result = await resetPassword.execute({ ...reset, correlationId });
    if (typeof result === 'string') throw REFUSALS[result]();
    sendTokens(res, result, place, lifetimes);
  });

  return routes;
}
