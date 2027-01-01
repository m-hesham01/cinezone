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

export type ConfirmationResult = 'confirmed' | 'link-not-valid' | 'wrong-password';

const REFUSALS: Partial<Record<string, ConfirmationResult>> = {
  LINK_NOT_VALID: 'link-not-valid',
  WRONG_PASSWORD: 'wrong-password',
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

/** The answer is the same whether or not the email has an account, so there is nothing to return. */
export async function signUp(apiUrl: string, input: SignUp): Promise<void> {
  const account = signUpSchema.parse(input);
  const response = await post(`${apiUrl}/api/v1/auth/register`, account);
  if (!response.ok) throw new Error(`Signing up answered ${response.status}`);
}

interface Confirmation {
  token: string;
  password: string;
}

/** A link that was used, has expired or never existed is not valid. Throws if it can't be checked. */
export async function confirmEmail(
  apiUrl: string,
  confirmation: Confirmation,
): Promise<ConfirmationResult> {
  const body = { ...confirmation, refreshTokenIn: 'cookie' };
  const response = await post(`${apiUrl}/api/v1/auth/confirm-email`, body);
  if (response.ok) return 'confirmed';

  const problem = problemSchema.safeParse(await response.json());
  const refusal = REFUSALS[problem.data?.code ?? ''];
  if (refusal) return refusal;
  throw new Error(`Confirming an email answered ${response.status}`);
}
