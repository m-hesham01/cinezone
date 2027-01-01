import { z } from 'zod';
import { isEasyToGuess, MIN_PASSWORD_LENGTH } from './password';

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

const signInSchema = z.object({
  email: signUpSchema.shape.email,
  password: z.string().min(1, 'Please enter your password'),
});

export type Credentials = z.infer<typeof signUpSchema>;
export type Mistakes = Partial<Record<keyof Credentials, string>>;

const problemSchema = z.object({ code: z.string() });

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

interface Call<Refusal> {
  url: string;
  body: object;
  /** What each refusal means, by the code of its problem. */
  refusals: Partial<Record<string, Refusal>>;
}

/** Answers undefined when it worked. Throws when it can't tell, such as without a connection. */
async function send<Refusal>({ url, body, refusals }: Call<Refusal>): Promise<Refusal | undefined> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.ok) return undefined;

  const problem = problemSchema.safeParse(await response.json());
  const refusal = refusals[problem.data?.code ?? ''];
  if (refusal === undefined) throw new Error(`${url} answered ${response.status}`);
  return refusal;
}

const SIGN_IN_REFUSALS = {
  NO_ACCOUNT: 'no-account',
  WRONG_PASSWORD: 'wrong-password',
  EMAIL_NOT_CONFIRMED: 'code-sent',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

export async function signIn(apiUrl: string, input: Credentials) {
  const body = { ...signInSchema.parse(input), refreshTokenIn: 'cookie' };
  const url = `${apiUrl}/api/v1/auth/login`;
  const refusal = await send({ url, body, refusals: SIGN_IN_REFUSALS });
  const result = refusal ?? 'signed-in';
  return result;
}

const SIGN_UP_REFUSALS = {
  EMAIL_TAKEN: 'email-taken',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

/** Also sends a new code to someone who hasn't confirmed yet. */
export async function signUp(apiUrl: string, input: Credentials) {
  const body = signUpSchema.parse(input);
  const url = `${apiUrl}/api/v1/auth/register`;
  const refusal = await send({ url, body, refusals: SIGN_UP_REFUSALS });
  const result = refusal ?? 'code-sent';
  return result;
}

const CODE_REFUSALS = {
  CODE_NOT_VALID: 'code-not-valid',
  NEW_CODE_SENT: 'new-code-sent',
  SIGN_UP_REPLACED: 'sign-up-replaced',
  TOO_MANY_CODES: 'too-many-codes',
} as const;

export async function confirmEmail(apiUrl: string, input: Credentials & { code: string }) {
  const body = { ...input, refreshTokenIn: 'cookie' };
  const url = `${apiUrl}/api/v1/auth/confirm-email`;
  const refusal = await send({ url, body, refusals: CODE_REFUSALS });
  const result = refusal ?? 'confirmed';
  return result;
}
