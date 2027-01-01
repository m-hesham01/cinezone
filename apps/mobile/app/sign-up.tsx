import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { findMistakes, signUp, type SignUpErrors } from '../src/accounts';
import { API_URL } from '../src/api-url';
import { Button } from '../src/ui/button';
import { Screen } from '../src/ui/screen';
import { ErrorMessage, Message, Title } from '../src/ui/text';
import { TextField } from '../src/ui/text-field';

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mistakes, setMistakes] = useState<SignUpErrors>({});
  const registration = useMutation({
    mutationFn: () => signUp(API_URL, { email, password }),
    networkMode: 'always',
  });

  const submit = () => {
    const found = findMistakes({ email, password });
    setMistakes(found);
    const isValid = Object.keys(found).length === 0;
    if (isValid && !registration.isPending) registration.mutate();
  };

  if (registration.isSuccess) {
    return (
      <Screen tabTitle="Create account | CineZone">
        <Title>Check your email to finish signing up</Title>
        <Message>
          We sent a message to {email.trim()}. The link in it works once, for 24 hours. If you lose
          it, sign up again and we’ll send a new one.
        </Message>
      </Screen>
    );
  }

  return (
    <Screen tabTitle="Create account | CineZone">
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
        onChangeText={setPassword}
        error={mistakes.password}
        placeholder="At least 10 characters"
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        onSubmitEditing={submit}
      />
      {registration.isError && (
        <ErrorMessage>Can’t reach CineZone. Check your connection.</ErrorMessage>
      )}
      <Button label="Create account" onPress={submit} isBusy={registration.isPending} />
    </Screen>
  );
}
