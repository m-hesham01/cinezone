import commonPasswords from './common-passwords.json';

export const MIN_PASSWORD_LENGTH = 10;
const MIN_DIFFERENT_CHARACTERS = 5;
const LONG = 12;
const VERY_LONG = 16;
const MANY_KINDS = 3;

const COMMON = new Set(commonPasswords.passwords.split(' '));
const KINDS = [/\p{Ll}/u, /\p{Lu}/u, /\p{N}/u, /[^\p{L}\p{N}]/u];

/** From weakest to strongest. A weak password is refused. */
export const STRENGTHS = ['weak', 'fair', 'good', 'strong'] as const;
export type Strength = (typeof STRENGTHS)[number];

/** True for a much used password, or one that mostly repeats itself. */
export function isEasyToGuess(password: string): boolean {
  const lowerCase = password.toLowerCase();
  const isRepetitive = new Set(lowerCase).size < MIN_DIFFERENT_CHARACTERS;
  const result = isRepetitive || COMMON.has(lowerCase);
  return result;
}

/** What a password needs, in the order people see it. */
export function checkPassword(password: string) {
  const isLongEnough = password.length >= MIN_PASSWORD_LENGTH;
  const checks = [
    { label: `At least ${MIN_PASSWORD_LENGTH} characters`, isMet: isLongEnough },
    // The list only holds passwords that are long enough, so a shorter one can't pass yet.
    { label: 'Not too easy to guess', isMet: isLongEnough && !isEasyToGuess(password) },
  ];
  return checks;
}

/** Length counts most. Mixing kinds of characters helps, but is never required. */
export function measureStrength(password: string): Strength {
  const isRefused = checkPassword(password).some(({ isMet }) => !isMet);
  if (isRefused) return 'weak';

  const kinds = KINDS.filter((kind) => kind.test(password)).length;
  const merits = [password.length >= LONG, password.length >= VERY_LONG, kinds >= MANY_KINDS];
  const score = merits.filter(Boolean).length;
  if (score === 0) return 'fair';

  const strength = score === 1 ? 'good' : 'strong';
  return strength;
}
