import { useState } from 'react';
import { readClipboard } from './clipboard';
import { useCountdown } from './countdown';

export const CODE_LENGTH = 6;
/** Time for the email to arrive before asking again. Identity limits codes per hour as well. */
const RESEND_WAIT_SECONDS = 60;
export const TOO_MANY_CODES = 'Too many codes for this email. Please try again in an hour.';

const MISTAKES = {
  'email-taken': 'This email is confirmed already. Go back and sign in.',
  'no-account': 'There is no account with this email any more. Go back and create one.',
  'code-not-valid': 'That code isn’t right, or has expired. Check your newest email.',
  'new-code-sent': 'Too many wrong attempts, so we’ve emailed you a new code.',
  'sign-up-replaced': 'Someone else signed up with this email. Resend the code to continue.',
  'too-many-codes': TOO_MANY_CODES,
};

export type CodeAnswer = 'code-sent' | keyof typeof MISTAKES;

/** Pasted codes may come with spaces. Anything but a digit can never belong. */
function onlyDigits(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
  return digits;
}

/** The code someone is typing in, wherever one is asked for, and what there is to say about it. */
export function useCodeEntry(email: string) {
  const [code, setCode] = useState('');
  const [mistake, setMistake] = useState<string>();
  const [note, setNote] = useState(`We’ve emailed a 6-digit code to ${email}.`);
  const resendWait = useCountdown(RESEND_WAIT_SECONDS);

  /** Answers the code once a new one is whole. */
  const change = (changed: string): string | undefined => {
    const digits = onlyDigits(changed);
    setCode(digits);
    setMistake(undefined);
    const isNewAndWhole = digits.length === CODE_LENGTH && digits !== code;
    return isNewAndWhole ? digits : undefined;
  };

  const paste = async (): Promise<string | undefined> => {
    const pasted = await readClipboard();
    if (pasted === null) return undefined;

    const isWhole = onlyDigits(pasted).length === CODE_LENGTH;
    if (isWhole) return change(pasted);
    setMistake(`Copy the ${CODE_LENGTH}-digit code from the email first`);
    return undefined;
  };

  const checkWhole = (): boolean => {
    const isWhole = code.length === CODE_LENGTH;
    if (!isWhole) setMistake(`Please enter all ${CODE_LENGTH} digits`);
    return isWhole;
  };

  const showAnswer = (answer: CodeAnswer) => {
    setCode('');
    if (answer === 'code-sent' || answer === 'new-code-sent') resendWait.restart();
    setMistake(answer === 'code-sent' ? undefined : MISTAKES[answer]);
    if (answer === 'code-sent') setNote(`We’ve emailed a new code to ${email}.`);
  };

  const { secondsLeft: resendWaitSeconds } = resendWait;
  return { code, mistake, note, resendWaitSeconds, change, paste, checkWhole, showAnswer };
}
