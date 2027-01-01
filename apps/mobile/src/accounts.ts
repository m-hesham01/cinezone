import { z } from 'zod';
import { isEasyToGuess, MIN_PASSWORD_LENGTH } from './password';
import { send } from './send';

// Identity checks the lengths again. Easy passwords are only refused here (ADR 0007).
const MAX_PASSWORD_LENGTH = 128;

export const signUpSchema = z.object({
  email: z.string().trim().pipe(z.email('Please enter a valid email address')),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
    .max(MAX_PASSWORD_LENGTH, `Use at most ${MAX_PASSWORD_LENGTH} characters`)
    .refine((password) => !isEasyToGuess(password), 'Choose a password that is harder to guess'),
});

export const signInSchema = z.object({
  email: signUpSchema.shape.email,
  password: z.string().min(1, 'Please enter your password'),
});

export type Credentials = z.infer<typeof signUpSchema>;
export type Mistakes = Partial<Record<keyof Credentials, string>>;

/** The first mistake in each field. Empty when there are none. */
function findMistakes(schema: typeof signUpSchema | typeof signInSchema, input: Credentials) {
  const { error } = schema.safeParse(input);
  if (!error) return {};

  const { fieldErrors } = z.flattenError(error);
  const mistakes: Mistakes = {
    email: fieldErrors.email?.[0],
    password: fieldErrors.password?.[0],
  };
  return mistakes;
}

export const findSignUpMistakes = (input: Credentials) => findMistakes(signUpSchema, input);
/** An old password may break today's rules, so this only checks that there is one. */
export const findSignInMistakes = (input: Credentials) => findMistakes(signInSchema, input);

/** For a screen that only asks for the email. */
export function findEmailMistakes({ email }: Pick<Credentials, 'email'>): Mistakes {
  const { error } = signUpSchema.shape.email.safeParse(email);
  const mistakes = error ? { email: error.issues[0]?.message } : {};
  return mistakes;
}

/** For a screen that only asks for a new password. */
export function findNewPasswordMistake(password: string): string | undefined {
  const { error } = signUpSchema.shape.password.safeParse(password);
  const mistake = error?.issues[0]?.message;
  return mistake;
}

const SIGN_UP_REFUSALS = {
  EMAIL_TAKEN: 'email-taken',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

/** Also sends a new code to someone who hasn't confirmed yet. */
export async function signUp(apiUrl: string, input: Credentials) {
  const body = signUpSchema.parse(input);
  const url = `${apiUrl}/api/v1/auth/register`;
  const { refusal } = await send({ url, body, refusals: SIGN_UP_REFUSALS });
  const result = refusal ?? 'code-sent';
  return result;
}

const RESET_REFUSALS = {
  NO_ACCOUNT: 'no-account',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

export async function requestPasswordReset(apiUrl: string, email: string) {
  const body = { email: signUpSchema.shape.email.parse(email) };
  const url = `${apiUrl}/api/v1/auth/password-reset`;
  const { refusal } = await send({ url, body, refusals: RESET_REFUSALS });
  const result = refusal ?? 'code-sent';
  return result;
}
