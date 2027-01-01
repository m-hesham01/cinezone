import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { findMistakes, signUp, type SignUpErrors } from '../src/accounts';
import { API_URL } from '../src/api-url';
import { Button } from '../src/ui/button';
import { Screen } from '../src/ui/screen';
import { PasswordFeedback } from '../src/ui/password-feedback';
import { ErrorMessage, Message, Title } from '../src/ui/text';
import { TextField } from '../src/ui/text-field';

const TAB_TITLE = 'Create account | CineZone';

function CheckYourEmail({ email }: { email: string }) {
  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Check your email to finish signing up</Title>
      <Message>We’ve emailed {email}.</Message>
      <Message>The link works once, for 24 hours.</Message>
      <Message>Lost it? Sign up again for a new one.</Message>
    </Screen>
  );
}

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mistakes, setMistakes] = useState<SignUpErrors>({});
  const registration = useMutation({
    mutationFn: () => signUp(API_URL, { email, password }),
    networkMode: 'always',
  });

  const changePassword = (changed: string) => {
    setPassword(changed);
    setMistakes(({ email: emailMistake }) => ({ email: emailMistake }));
  };

  const submit = () => {
    const found = findMistakes({ email, password });
    setMistakes(found);
    const isValid = Object.keys(found).length === 0;
    if (isValid && !registration.isPending) registration.mutate();
  };

  if (registration.isSuccess) {
    return <CheckYourEmail email={email.trim()} />;
  }

  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Save your seat</Title>
      <Message>Create an account to keep your tickets in one place.</Message>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={mistakes.email}
        autoCapitalize="none"
        autoComplete="email"
        inputMode="email"
        onSubmitEditing={submit}
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={changePassword}
        error={mistakes.password}
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        onSubmitEditing={submit}
      />
      <PasswordFeedback password={password} />
      {registration.isError && (
        <ErrorMessage>Can’t reach CineZone. Check your connection.</ErrorMessage>
      )}
      <Button label="Create account" onPress={submit} isBusy={registration.isPending} />
    </Screen>
  );
}
