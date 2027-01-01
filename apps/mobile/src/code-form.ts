import { useMutation } from '@tanstack/react-query';
import { signUp, type Credentials } from './accounts';
import { API_URL } from './api-url';
import { useCodeEntry, type CodeAnswer } from './code-entry';
import { sessions, useMarkSignedIn } from './use-session';

/** Who the code is for, and how long they want to stay signed in. */
export type UnconfirmedAccount = Credentials & { keepSignedIn: boolean };

function useCodeRequests(
  { keepSignedIn, ...account }: UnconfirmedAccount,
  onAnswer: (answer: CodeAnswer | 'signed-in') => void,
) {
  const confirmation = useMutation({
    mutationFn: (code: string) => sessions.confirmEmail({ ...account, keepSignedIn, code }),
    networkMode: 'always',
    onSuccess: onAnswer,
  });
  // Signing up again with the same details replaces the code.
  const renewal = useMutation({
    mutationFn: () => signUp(API_URL, account),
    networkMode: 'always',
    onSuccess: onAnswer,
  });
  return { confirmation, renewal };
}

/** What was typed on the code screen, and what came of it. */
export function useCodeForm(account: UnconfirmedAccount) {
  const markSignedIn = useMarkSignedIn();
  const entry = useCodeEntry(account.email);
  const { confirmation, renewal } = useCodeRequests(account, (answer) => {
    if (answer === 'signed-in') markSignedIn();
    else entry.showAnswer(answer);
  });
  const isBusy = confirmation.isPending || renewal.isPending;

  const send = (code: string) => {
    if (isBusy) return;
    renewal.reset();
    confirmation.mutate(code);
  };
  // A whole code, typed or pasted, needs no button.
  const changeCode = (changed: string) => {
    const whole = entry.change(changed);
    if (whole !== undefined) send(whole);
  };
  const pasteCode = async () => {
    const whole = await entry.paste();
    if (whole !== undefined) send(whole);
  };
  const submit = () => {
    if (entry.checkWhole()) send(entry.code);
  };
  const resendCode = () => {
    confirmation.reset();
    renewal.mutate();
  };

  const isUnreachable = confirmation.isError || renewal.isError;
  return { ...entry, isBusy, isUnreachable, changeCode, pasteCode, submit, resendCode };
}
