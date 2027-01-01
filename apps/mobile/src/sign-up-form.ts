import { useState } from 'react';
import { findMistakes, type SignUpErrors } from './accounts';

/** What was typed on the sign-up screen, and what is wrong with it. */
export function useSignUpForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mistakes, setMistakes] = useState<SignUpErrors>({});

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
