import type { SignUp } from './accounts';
import { useCodeForm } from './code-form';
import { Button, ButtonLink } from './ui/button';
import { Screen } from './ui/screen';
import { ErrorMessage, Message, Title } from './ui/text';
import { TextField } from './ui/text-field';

const TAB_TITLE = 'Confirm your email | CineZone';

/** The last step of signing up. The password goes along, so nobody has to type it twice. */
export function EnterCode(account: SignUp) {
  const form = useCodeForm(account);

  if (form.isConfirmed) {
    return (
      <Screen tabTitle={TAB_TITLE}>
        <Title>Your email is confirmed</Title>
        <Message>Your account is ready.</Message>
        <ButtonLink label="Go to CineZone" href="/" />
      </Screen>
    );
  }

  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Enter your code</Title>
      <Message>{form.note}</Message>
      <TextField
        label="Code"
        value={form.code}
        onChangeText={form.changeCode}
        error={form.mistake}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        onSubmitEditing={form.submit}
      />
      {form.isUnreachable && (
        <ErrorMessage>Can’t reach CineZone. Check your connection.</ErrorMessage>
      )}
      <Button label="Confirm email" onPress={form.submit} isBusy={form.isBusy} />
      <Button label="Send a new code" onPress={form.sendNewCode} isBusy={form.isBusy} isQuiet />
    </Screen>
  );
}
