import { randomInt } from 'node:crypto';

export const CODE_LENGTH = 6;

export function createCode(): string {
  const number = randomInt(10 ** CODE_LENGTH);
  const code = number.toString().padStart(CODE_LENGTH, '0');
  return code;
}
