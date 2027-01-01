import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useAccountForm } from './account-form';
import { findEmailMistakes, requestPasswordReset } from './accounts';
import { API_URL } from './api-url';
import { useEntry } from './entry';

/** The form that asks for a code, and where each answer leads. */
export function useForgotPassword() {
  const router = useRouter();
  const { setRedirect } = useEntry();
  const form = useAccountForm(findEmailMistakes);
  const request = useMutation({
    mutationFn: () => requestPasswordReset(API_URL, form.email),
    networkMode: 'always',
    onSuccess: (result) => {
      if (result !== 'no-account') return;
      setRedirect(result);
      router.replace('/sign-up');
    },
  });

  const submit = () => {
    const isValid = form.checkAll();
    if (isValid && !request.isPending) request.mutate();
  };
  // What went wrong was about the old email.
  const changeEmail = (changed: string) => {
    request.reset();
    form.changeEmail(changed);
  };
  const { data: result, isPending, isError } = request;
  return { ...form, result, isPending, isError, changeEmail, submit };
}
