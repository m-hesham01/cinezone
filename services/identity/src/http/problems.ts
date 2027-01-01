import { HttpProblem } from '@cinezone/http';

export const tooManyCodes = () =>
  new HttpProblem(429, 'TOO_MANY_CODES', 'Too many codes for this email. Try again in an hour.');
