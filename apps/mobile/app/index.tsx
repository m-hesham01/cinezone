import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { EnterCode } from '../src/enter-code';
import { useEntry } from '../src/entry';
import { SignedIn } from '../src/signed-in';
import { Button } from '../src/ui/button';
import { EmailField } from '../src/ui/email-field';
import { useLaunchAnimation } from '../src/ui/launch-animation';
import { StackedLogo } from '../src/ui/logo';
import { PasswordField } from '../src/ui/password-field';
import { Screen } from '../src/ui/screen';
import { ErrorMessage, Message, Title } from '../src/ui/text';
import { TextLink } from '../src/ui/text-link';
import { spacing } from '../src/ui/theme';
import { useSignIn } from '../src/use-sign-in';
import { UNREACHABLE, useTrouble } from '../src/use-trouble';

type Form = ReturnType<typeof useSignIn>;

function SignInFields({ form }: { form: Form }) {
  const { redirect, setRedirect } = useEntry();
  const trouble = useTrouble() ?? (form.isError ? UNREACHABLE : undefined);

  return (
    <>
      <Title>Sign in</Title>
      {redirect === 'email-taken' && (
        <Message>Looks like you already have an account with this email. Sign in instead.</Message>
      )}
      <EmailField
        value={form.email}
        onChangeText={form.changeEmail}
        onBlur={form.checkEmail}
        error={form.mistakes.email}
        onSubmitEditing={form.submit}
      />
      <PasswordField
        label="Password"
        value={form.password}
        onChangeText={form.changePassword}
        error={form.mistakes.password ?? form.refusal}
        autoComplete="current-password"
        onSubmitEditing={form.submit}
      />
      {trouble !== undefined && <ErrorMessage>{trouble}</ErrorMessage>}
      <Button label="Sign in" onPress={form.submit} isBusy={form.isPending} />
      <TextLink
        question="Not a user?"
        label="Register instead"
        href="/sign-up"
        onPress={() => setRedirect(undefined)}
      />
    </>
  );
}

/** The first page until there are movies to show. */
export default function SignInScreen() {
  const form = useSignIn();
  const { logoRef, logo, content } = useLaunchAnimation();

  if (form.result === 'signed-in') return <SignedIn />;
  if (form.result === 'code-sent') {
    return <EnterCode email={form.email.trim()} password={form.password} />;
  }

  return (
    <Screen tabTitle="CineZone">
      <Animated.View ref={logoRef} style={[styles.logo, logo]}>
        <StackedLogo />
      </Animated.View>
      <Animated.View style={[styles.fields, content]}>
        <SignInFields form={form} />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: { marginBottom: spacing.medium },
  fields: { gap: spacing.medium },
});
