import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { EnterCode } from '../src/enter-code';
import { useEntry } from '../src/entry';
import { SignedIn } from '../src/signed-in';
import { Button } from '../src/ui/button';
import { Checkbox } from '../src/ui/checkbox';
import { EmailField } from '../src/ui/email-field';
import { useLaunchAnimation } from '../src/ui/launch-animation';
import { StackedLogo } from '../src/ui/logo';
import { PasswordField } from '../src/ui/password-field';
import { Screen } from '../src/ui/screen';
import { ErrorMessage, Message, Title } from '../src/ui/text';
import { TextLink } from '../src/ui/text-link';
import { spacing } from '../src/ui/theme';
import { useSession } from '../src/use-session';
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
      <View style={styles.options}>
        <Checkbox
          label="Keep me signed in"
          isChecked={form.keepSignedIn}
          onChange={form.setKeepSignedIn}
        />
        <TextLink
          label="Forgot password?"
          href="/forgot-password"
          onPress={() => setRedirect(undefined)}
        />
      </View>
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

function SignInScreen() {
  const form = useSignIn();
  const { logoRef, logo, content } = useLaunchAnimation();

  if (form.result === 'code-sent') {
    const { email, password, keepSignedIn } = form;
    return <EnterCode email={email.trim()} password={password} keepSignedIn={keepSignedIn} />;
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

/** The first page until there are movies to show. Signing out starts with an empty form again. */
export default function HomeScreen() {
  const { isSignedIn } = useSession();
  const screen = isSignedIn ? <SignedIn /> : <SignInScreen />;
  return screen;
}

const styles = StyleSheet.create({
  logo: { marginBottom: spacing.medium },
  fields: { gap: spacing.medium },
  // On a narrow phone, or with large text, the link goes below.
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
