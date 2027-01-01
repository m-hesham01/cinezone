import { useCodeForm, type UnconfirmedAccount } from './code-form';
import { CodeInput, ResendButton } from './code-input';
import { Button } from './ui/button';
import { Screen } from './ui/screen';
import { ErrorMessage, Message, Title } from './ui/text';
import { UNREACHABLE } from './use-trouble';

const TAB_TITLE = 'Confirm your email | CineZone';

/** The last step of signing up, or of signing in before the email was confirmed. The password goes along, so nobody has to type it twice. */
export function EnterCode(account: UnconfirmedAccount) {
  const form = useCodeForm(account);
  const { isBusy } = form;

  return (
    <Screen tabTitle={TAB_TITLE}>
      <Title>Enter your code</Title>
      <Message>{form.note}</Message>
      <CodeInput
        code={form.code}
        mistake={form.mistake}
        isBusy={isBusy}
        onChange={form.changeCode}
        onPaste={form.pasteCode}
        onSubmit={form.submit}
      />
      {form.isUnreachable && <ErrorMessage>{UNREACHABLE}</ErrorMessage>}
      <Button label="Confirm email" onPress={form.submit} isBusy={isBusy} />
      <ResendButton
        waitSeconds={form.resendWaitSeconds}
        isBusy={isBusy}
        onPress={form.resendCode}
      />
    </Screen>
  );
}
