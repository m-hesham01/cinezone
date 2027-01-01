import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { findNewPasswordMistake, requestPasswordReset, type Credentials } from './accounts';
import { API_URL } from './api-url';
import { useCodeEntry, type CodeAnswer } from './code-entry';
import { sessions, useMarkSignedIn } from './use-session';

function useResetRequests(email: string, onAnswer: (answer: CodeAnswer | 'signed-in') => void) {
  const confirmation = useMutation({
    mutationFn: (input: Omit<Credentials, 'email'> & { code: string }) =>
      sessions.resetPassword({ email, ...input }),
    networkMode: 'always',
    onSuccess: onAnswer,
  });
  const renewal = useMutation({
    mutationFn: () => requestPasswordReset(API_URL, email),
    networkMode: 'always',
    onSuccess: onAnswer,
  });
  return { confirmation, renewal };
}

/** The emailed code and the new password, which are sent together. */
export function useResetForm(email: string) {
  const markSignedIn = useMarkSignedIn();
  const entry = useCodeEntry(email);
  const [password, setPassword] = useState('');
  const [passwordMistake, setPasswordMistake] = useState<string>();
  const { confirmation, renewal } = useResetRequests(email, (answer) => {
    if (answer === 'signed-in') markSignedIn();
    else entry.showAnswer(answer);
  });
  const isBusy = confirmation.isPending || renewal.isPending;

  const changePassword = (changed: string) => {
    setPassword(changed);
    setPasswordMistake(undefined);
  };
  const submit = () => {
    const isCodeWhole = entry.checkWhole();
    const mistake = findNewPasswordMistake(password);
    setPasswordMistake(mistake);
    if (!isCodeWhole || mistake !== undefined || isBusy) return;
    renewal.reset();
    confirmation.mutate({ code: entry.code, password });
  };
  const resendCode = () => {
    confirmation.reset();
    renewal.mutate();
  };

  const isUnreachable = confirmation.isError || renewal.isError;
  return {
    ...entry,
    password,
    passwordMistake,
    isBusy,
    isUnreachable,
    changePassword,
    submit,
    resendCode,
  };
}
