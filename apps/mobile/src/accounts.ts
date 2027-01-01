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

export type SignUp = z.infer<typeof signUpSchema>;
export type SignUpErrors = Partial<Record<keyof SignUp, string>>;

type Refusal = 'code-not-valid' | 'new-code-sent' | 'sign-up-replaced' | 'too-many-codes';
export type ConfirmationResult = 'confirmed' | Refusal;

const REFUSALS: Partial<Record<string, Refusal>> = {
  CODE_NOT_VALID: 'code-not-valid',
  NEW_CODE_SENT: 'new-code-sent',
  SIGN_UP_REPLACED: 'sign-up-replaced',
  TOO_MANY_CODES: 'too-many-codes',
};

const problemSchema = z.object({ code: z.string() });

/** The first mistake in each field. Empty when there are none. */
export function findMistakes(input: SignUp): SignUpErrors {
  const { error } = signUpSchema.safeParse(input);
  if (!error) return {};

  const { fieldErrors } = z.flattenError(error);
  const mistakes = { email: fieldErrors.email?.[0], password: fieldErrors.password?.[0] };
  return mistakes;
}

async function post(url: string, body: object): Promise<Response> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return response;
}

async function readRefusal(response: Response): Promise<Refusal | undefined> {
  const problem = problemSchema.safeParse(await response.json());
  const refusal = REFUSALS[problem.data?.code ?? ''];
  return refusal;
}

/** Also sends a new code to someone who hasn't confirmed yet. Throws when it can't be done. */
export async function signUp(
  apiUrl: string,
  input: SignUp,
): Promise<'code-sent' | 'too-many-codes'> {
  const account = signUpSchema.parse(input);
  const response = await post(`${apiUrl}/api/v1/auth/register`, account);
  if (response.ok) return 'code-sent';

  const refusal = await readRefusal(response);
  if (refusal === 'too-many-codes') return refusal;
  throw new Error(`Signing up answered ${response.status}`);
}

interface Confirmation extends SignUp {
  code: string;
}

export async function confirmEmail(
  apiUrl: string,
  confirmation: Confirmation,
): Promise<ConfirmationResult> {
  const body = { ...confirmation, refreshTokenIn: 'cookie' };
  const response = await post(`${apiUrl}/api/v1/auth/confirm-email`, body);
  if (response.ok) return 'confirmed';

  const refusal = await readRefusal(response);
  if (refusal) return refusal;
  throw new Error(`Confirming an email answered ${response.status}`);
}
