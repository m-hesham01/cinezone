import type { SignUp } from './accounts';
import { CODE_LENGTH, useCodeForm } from './code-form';
import { formatSeconds } from './countdown';
import { Button, ButtonLink } from './ui/button';
import { CodeField } from './ui/code-field';
import { Screen } from './ui/screen';
import { ErrorMessage, Message, Title } from './ui/text';

const TAB_TITLE = 'Confirm your email | CineZone';

/** The last step of signing up. The password goes along, so nobody has to type it twice. */
export function EnterCode(account: SignUp) {
  const form = useCodeForm(account);
  const { resendWaitSeconds } = form;
  const isWaiting = resendWaitSeconds > 0;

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
      <CodeField
        label="Code"
        length={CODE_LENGTH}
        value={form.code}
        onChangeText={form.changeCode}
        error={form.mistake}
        onSubmitEditing={form.submit}
      />
      {form.isUnreachable && (
        <ErrorMessage>Can’t reach CineZone. Check your connection.</ErrorMessage>
      )}
      <Button label="Confirm email" onPress={form.submit} isBusy={form.isBusy} />
      <Button
        label={isWaiting ? `Resend code in ${formatSeconds(resendWaitSeconds)}` : 'Resend code'}
        onPress={form.resendCode}
        isBusy={form.isBusy}
        isDisabled={isWaiting}
        isQuiet
      />
    </Screen>
  );
}
