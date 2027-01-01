import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useAccountForm } from './account-form';
import { findSignUpMistakes, signUp } from './accounts';
import { API_URL } from './api-url';
import { useEntry } from './entry';

/** The sign-up form, and where each answer leads. */
export function useSignUp() {
  const router = useRouter();
  const { setRedirect } = useEntry();
  const form = useAccountForm(findSignUpMistakes);
  const { email, password } = form;
  const registration = useMutation({
    mutationFn: () => signUp(API_URL, { email, password }),
    networkMode: 'always',
    onSuccess: (result) => {
      if (result !== 'email-taken') return;
      setRedirect(result);
      router.dismissTo('/');
    },
  });

  const submit = () => {
    const isValid = form.checkAll();
    if (isValid && !registration.isPending) registration.mutate();
  };
  const { data: result, isPending, isError } = registration;
  return { ...form, result, isPending, isError, submit };
}
