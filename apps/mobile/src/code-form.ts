import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { confirmEmail, signUp, type Credentials } from './accounts';
import { API_URL } from './api-url';
import { useCountdown } from './countdown';

export const CODE_LENGTH = 6;
/** Time for the email to arrive before asking again. Identity limits codes per hour as well. */
const RESEND_WAIT_SECONDS = 60;

const MISTAKES = {
  'email-taken': 'This email is confirmed already. Go back and sign in.',
  'code-not-valid': 'That code isn’t right, or has expired. Check your newest email.',
  'new-code-sent': 'Too many wrong attempts, so we’ve emailed you a new code.',
  'sign-up-replaced': 'Someone else signed up with this email. Resend the code to continue.',
  'too-many-codes': 'Too many codes for this email. Please try again in an hour.',
};

/** Pasted codes may come with spaces. Anything but a digit can never belong. */
function onlyDigits(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
  return digits;
}

type CodeAnswer = 'confirmed' | 'code-sent' | keyof typeof MISTAKES;

function useCodeRequests({ email, password }: Credentials, onAnswer: (answer: CodeAnswer) => void) {
  const confirmation = useMutation({
    mutationFn: (code: string) => confirmEmail(API_URL, { email, password, code }),
    networkMode: 'always',
    onSuccess: onAnswer,
  });
  // Signing up again with the same details replaces the code.
  const renewal = useMutation({
    mutationFn: () => signUp(API_URL, { email, password }),
    networkMode: 'always',
    onSuccess: onAnswer,
  });
  return { confirmation, renewal };
}

/** What was typed on the code screen, and what came of it. */
export function useCodeForm(account: Credentials) {
  const [code, setCode] = useState('');
  const [mistake, setMistake] = useState<string>();
  const [note, setNote] = useState(`We’ve emailed a 6-digit code to ${account.email}.`);

  const resendWait = useCountdown(RESEND_WAIT_SECONDS);

  const { confirmation, renewal } = useCodeRequests(account, (answer) => {
    if (answer === 'confirmed') return;
    setCode('');
    if (answer === 'code-sent' || answer === 'new-code-sent') resendWait.restart();
    setMistake(answer === 'code-sent' ? undefined : MISTAKES[answer]);
    if (answer === 'code-sent') setNote(`We’ve emailed a new code to ${account.email}.`);
  });
  const isBusy = confirmation.isPending || renewal.isPending;

  const send = (entered: string) => {
    if (isBusy) return;
    if (entered.length < CODE_LENGTH) {
      setMistake(`Please enter all ${CODE_LENGTH} digits`);
      return;
    }
    renewal.reset();
    confirmation.mutate(entered);
  };

  const changeCode = (changed: string) => {
    const digits = onlyDigits(changed);
    setCode(digits);
    setMistake(undefined);
    // A whole code, typed or pasted, needs no button.
    if (digits.length === CODE_LENGTH && digits !== code) send(digits);
  };

  const submit = () => send(code);

  const resendCode = () => {
    confirmation.reset();
    renewal.mutate();
  };

  const isConfirmed = confirmation.data === 'confirmed';
  const isUnreachable = confirmation.isError || renewal.isError;
  return {
    code,
    note,
    mistake,
    isBusy,
    isConfirmed,
    isUnreachable,
    changeCode,
    submit,
    resendCode,
    resendWaitSeconds: resendWait.secondsLeft,
  };
}
