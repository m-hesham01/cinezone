import { Button } from './ui/button';
import { Screen } from './ui/screen';
import { ErrorMessage, Message, Title } from './ui/text';
import { useSignOut } from './use-session';
import { UNREACHABLE } from './use-trouble';

/** Where signing in leads until there are movies to show. */
export function SignedIn() {
  const signOut = useSignOut();

  return (
    <Screen tabTitle="CineZone">
      <Title>You’re signed in</Title>
      <Message>Movies and showtimes are coming soon.</Message>
      {signOut.isError && <ErrorMessage>{UNREACHABLE}</ErrorMessage>}
      <Button label="Sign out" onPress={signOut.mutate} isBusy={signOut.isPending} isQuiet />
    </Screen>
  );
}
