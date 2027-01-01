import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { confirmEmail } from '../src/accounts';
import { API_URL } from '../src/api-url';
import { Button, ButtonLink } from '../src/ui/button';
import { PasswordField } from '../src/ui/password-field';
import { Screen } from '../src/ui/screen';
import { ErrorMessage, Message, Title } from '../src/ui/text';

const TAB_TITLE = 'Confirm your email | CineZone';
const NO_PASSWORD = 'Please enter your password';
const WRONG_PASSWORD =
  'That isn’t the password this account was made with. If you’re sure of yours, sign up again.';

function LinkNotValid() {
  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>This link has expired or was already used.</Title>
      <Message>If you haven’t confirmed your email yet, sign up again to get a new link.</Message>
      <ButtonLink label="Create account" href="/sign-up" />
    </Screen>
  );
}

function Confirmed() {
  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Your email is confirmed</Title>
      <Message>Your account is ready.</Message>
      <ButtonLink label="Go to CineZone" href="/" />
    </Screen>
  );
}

export default function ConfirmEmailScreen() {
  // The token comes after the #, which browsers never send to a server, so it stays out of logs.
  const { '#': token = '' } = useLocalSearchParams<{ '#'?: string }>();
  const [password, setPassword] = useState('');
  const [mistake, setMistake] = useState<string>();
  const confirmation = useMutation({
    mutationFn: () => confirmEmail(API_URL, { token, password }),
    networkMode: 'always',
    onSuccess: (result) => setMistake(result === 'wrong-password' ? WRONG_PASSWORD : undefined),
  });

  const changePassword = (changed: string) => {
    setPassword(changed);
    setMistake(undefined);
  };

  const submit = () => {
    if (password === '') {
      setMistake(NO_PASSWORD);
      return;
    }
    if (!confirmation.isPending) confirmation.mutate();
  };

  if (token === '' || confirmation.data === 'link-not-valid') return <LinkNotValid />;
  if (confirmation.data === 'confirmed') return <Confirmed />;

  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Confirm your email</Title>
      <Message>Enter the password you chose when you signed up.</Message>
      <PasswordField
        label="Password"
        value={password}
        onChangeText={changePassword}
        error={mistake}
        autoComplete="current-password"
        onSubmitEditing={submit}
      />
      {confirmation.isError && (
        <ErrorMessage>Can’t reach CineZone. Check your connection.</ErrorMessage>
      )}
      <Button label="Confirm email" onPress={submit} isBusy={confirmation.isPending} />
    </Screen>
  );
}
