import { EnterCode } from '../src/enter-code';
import { useEntry } from '../src/entry';
import { Button } from '../src/ui/button';
import { EmailField } from '../src/ui/email-field';
import { Screen } from '../src/ui/screen';
import { PasswordFeedback } from '../src/ui/password-feedback';
import { PasswordField } from '../src/ui/password-field';
import { ErrorMessage, Message, Title } from '../src/ui/text';
import { TextLink } from '../src/ui/text-link';
import { useSignUp } from '../src/use-sign-up';
import { UNREACHABLE } from '../src/use-trouble';

const TAB_TITLE = 'Create account | CineZone';

export default function SignUpScreen() {
  const { redirect, setRedirect } = useEntry();
  const form = useSignUp();
  const { email, password, mistakes } = form;

  if (form.result === 'code-sent') {
    return <EnterCode email={email.trim()} password={password} keepSignedIn />;
  }

  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Save your seat</Title>
      <Message>
        {redirect === 'no-account'
          ? 'Looks like you don’t have an account with this email yet. Create one here.'
          : 'Create an account to keep your tickets in one place.'}
      </Message>
      <EmailField
        value={email}
        onChangeText={form.changeEmail}
        onBlur={form.checkEmail}
        error={mistakes.email}
        onSubmitEditing={form.submit}
      />
      <PasswordField
        label="Password"
        value={password}
        onChangeText={form.changePassword}
        error={mistakes.password}
        autoComplete="new-password"
        onSubmitEditing={form.submit}
      />
      <PasswordFeedback password={password} />
      {form.result === 'too-many-codes' && (
        <ErrorMessage>Too many codes for this email. Please try again in an hour.</ErrorMessage>
      )}
      {form.isError && <ErrorMessage>{UNREACHABLE}</ErrorMessage>}
      <Button label="Create account" onPress={form.submit} isBusy={form.isPending} />
      <TextLink
        question="Already have an account?"
        label="Sign in"
        href="/"
        dismissTo
        onPress={() => setRedirect(undefined)}
      />
    </Screen>
  );
}
