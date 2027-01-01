import { CodeInput, ResendButton } from './code-input';
import { useResetForm } from './reset-form';
import { Button } from './ui/button';
import { PasswordFeedback } from './ui/password-feedback';
import { PasswordField } from './ui/password-field';
import { Screen } from './ui/screen';
import { ErrorMessage, Message, Title } from './ui/text';
import { UNREACHABLE } from './use-trouble';

/** The last step for a forgotten password. Saving it signs in here, and out everywhere else. */
export function ChoosePassword({ email }: { email: string }) {
  const form = useResetForm(email);
  const { isBusy } = form;

  return (
    <Screen tabTitle="New password | CineZone">
      <Title>Choose a new password</Title>
      <Message>{form.note}</Message>
      <CodeInput
        code={form.code}
        mistake={form.mistake}
        isBusy={isBusy}
        onChange={form.change}
        onPaste={form.paste}
        onSubmit={form.submit}
      />
      <PasswordField
        label="New password"
        value={form.password}
        onChangeText={form.changePassword}
        error={form.passwordMistake}
        autoComplete="new-password"
        onSubmitEditing={form.submit}
      />
      <PasswordFeedback password={form.password} />
      {form.isUnreachable && <ErrorMessage>{UNREACHABLE}</ErrorMessage>}
      <Button label="Save password" onPress={form.submit} isBusy={isBusy} />
      <ResendButton
        waitSeconds={form.resendWaitSeconds}
        isBusy={isBusy}
        onPress={form.resendCode}
      />
    </Screen>
  );
}
