import { useMutation } from '@tanstack/react-query';
import { signUp } from '../src/accounts';
import { API_URL } from '../src/api-url';
import { useSignUpForm } from '../src/sign-up-form';
import { Button } from '../src/ui/button';
import { Screen } from '../src/ui/screen';
import { PasswordFeedback } from '../src/ui/password-feedback';
import { PasswordField } from '../src/ui/password-field';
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
  const form = useSignUpForm();
  const { email, password, mistakes } = form;
  const registration = useMutation({
    mutationFn: () => signUp(API_URL, { email, password }),
    networkMode: 'always',
  });

  const submit = () => {
    const isValid = form.checkAll();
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
        onChangeText={form.changeEmail}
        onBlur={form.checkEmail}
        error={mistakes.email}
        autoCapitalize="none"
        autoComplete="email"
        inputMode="email"
        onSubmitEditing={submit}
      />
      <PasswordField
        label="Password"
        value={password}
        onChangeText={form.changePassword}
        error={mistakes.password}
        autoComplete="new-password"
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
