import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useAccountForm } from './account-form';
import { findSignInMistakes, signIn } from './accounts';
import { API_URL } from './api-url';
import { useEntry } from './entry';

const MISTAKES = {
  'wrong-password': 'That password isn’t right',
  'too-many-codes': 'Too many codes for this email. Please try again in an hour.',
};

/** The sign-in form, and where each answer leads. */
export function useSignIn() {
  const router = useRouter();
  const { setRedirect } = useEntry();
  const form = useAccountForm(findSignInMistakes);
  const { email, password } = form;
  const attempt = useMutation({
    mutationFn: () => signIn(API_URL, { email, password }),
    networkMode: 'always',
    onSuccess: (result) => {
      if (result !== 'no-account') return;
      setRedirect(result);
      router.push('/sign-up');
    },
  });

  const submit = () => {
    const isValid = form.checkAll();
    if (isValid && !attempt.isPending) attempt.mutate();
  };
  // What went wrong was about the old password.
  const changePassword = (changed: string) => {
    attempt.reset();
    form.changePassword(changed);
  };
  const { data: result } = attempt;
  const isRefused = result === 'wrong-password' || result === 'too-many-codes';
  const refusal = isRefused ? MISTAKES[result] : undefined;
  const { isPending, isError } = attempt;
  return { ...form, result, refusal, isPending, isError, changePassword, submit };
}
