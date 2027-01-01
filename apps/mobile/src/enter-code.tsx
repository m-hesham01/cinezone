import { CODE_LENGTH, useCodeForm, type UnconfirmedAccount } from './code-form';
import { canPaste } from './clipboard';
import { formatSeconds } from './countdown';
import { Button } from './ui/button';
import { CodeField } from './ui/code-field';
import { Screen } from './ui/screen';
import { ErrorMessage, Message, Title } from './ui/text';
import { UNREACHABLE } from './use-trouble';

const TAB_TITLE = 'Confirm your email | CineZone';

/** The last step of signing up, or of signing in before the email was confirmed. The password goes along, so nobody has to type it twice. */
export function EnterCode(account: UnconfirmedAccount) {
  const form = useCodeForm(account);
  const { resendWaitSeconds } = form;
  const isWaiting = resendWaitSeconds > 0;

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
      {canPaste && (
        <Button label="Paste code" onPress={form.pasteCode} isBusy={form.isBusy} isQuiet />
      )}
      {form.isUnreachable && <ErrorMessage>{UNREACHABLE}</ErrorMessage>}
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
