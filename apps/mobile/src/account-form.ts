import { useState } from 'react';
import type { Credentials, Mistakes } from './accounts';
import { useEntry } from './entry';

/** What was typed on the sign-in or sign-up screen, and what is wrong with it. */
export function useAccountForm(findMistakes: (input: Credentials) => Mistakes) {
  const { email, setEmail } = useEntry();
  const [password, setPassword] = useState('');
  const [mistakes, setMistakes] = useState<Mistakes>({});

  const changeEmail = (changed: string) => {
    setEmail(changed);
    // The error goes away once the email is right, but never appears halfway through typing it.
    const isFixed = findMistakes({ email: changed, password }).email === undefined;
    if (isFixed) setMistakes(({ password: passwordMistake }) => ({ password: passwordMistake }));
  };

  const changePassword = (changed: string) => {
    setPassword(changed);
    setMistakes(({ email: emailMistake }) => ({ email: emailMistake }));
  };

  /** For when someone leaves the field. An empty one isn't a mistake until they submit. */
  const checkEmail = () => {
    if (email.trim() === '') return;
    const { email: emailMistake } = findMistakes({ email, password });
    setMistakes((found) => ({ ...found, email: emailMistake }));
  };

  /** Shows every mistake, and answers whether there were none. */
  const checkAll = (): boolean => {
    const found = findMistakes({ email, password });
    setMistakes(found);
    const isValid = Object.keys(found).length === 0;
    return isValid;
  };

  return { email, password, mistakes, changeEmail, changePassword, checkEmail, checkAll };
}
