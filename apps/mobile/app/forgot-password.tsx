import { ChoosePassword } from '../src/choose-password';
import { TOO_MANY_CODES } from '../src/code-entry';
import { Button } from '../src/ui/button';
import { EmailField } from '../src/ui/email-field';
import { Screen } from '../src/ui/screen';
import { ErrorMessage, Message, Title } from '../src/ui/text';
import { useForgotPassword } from '../src/use-forgot-password';
import { UNREACHABLE } from '../src/use-trouble';

export default function ForgotPasswordScreen() {
  const form = useForgotPassword();
  if (form.result === 'code-sent') return <ChoosePassword email={form.email.trim()} />;

  return (
    <Screen tabTitle="Forgot password | CineZone">
      <Title>Forgot your password?</Title>
      <Message>Enter the email of your account, and we’ll send you a code.</Message>
      <EmailField
        value={form.email}
        onChangeText={form.changeEmail}
        onBlur={form.checkEmail}
        error={form.mistakes.email}
        onSubmitEditing={form.submit}
      />
      {form.result === 'too-many-codes' && <ErrorMessage>{TOO_MANY_CODES}</ErrorMessage>}
      {form.isError && <ErrorMessage>{UNREACHABLE}</ErrorMessage>}
      <Button label="Send code" onPress={form.submit} isBusy={form.isPending} />
    </Screen>
  );
}
