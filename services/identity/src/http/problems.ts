import { HttpProblem } from '@cinezone/http';

export const codeNotValid = () =>
  new HttpProblem(400, 'CODE_NOT_VALID', 'That code isn’t right, or has expired.');

export const newCodeSent = () =>
  new HttpProblem(400, 'NEW_CODE_SENT', 'Too many wrong attempts. We’ve emailed you a new code.');

export const noAccount = () =>
  new HttpProblem(400, 'NO_ACCOUNT', 'There is no account with this email yet. Sign up first.');

export const tooManyCodes = () =>
  new HttpProblem(429, 'TOO_MANY_CODES', 'Too many codes for this email. Try again in an hour.');
