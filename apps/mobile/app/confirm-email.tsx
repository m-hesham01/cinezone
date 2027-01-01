import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { confirmEmail } from '../src/accounts';
import { API_URL } from '../src/api-url';
import { Button, ButtonLink } from '../src/ui/button';
import { Screen } from '../src/ui/screen';
import { Message, Title } from '../src/ui/text';

const TAB_TITLE = 'Confirm your email | CineZone';

export default function ConfirmEmailScreen() {
  // The token comes after the #, which browsers never send to a server, so it stays out of logs.
  const { '#': token = '' } = useLocalSearchParams<{ '#'?: string }>();

  // A query, not a mutation: it runs once per token however often the screen renders, and the link
  // only works once. It is never repeated on its own.
  const confirmation = useQuery({
    queryKey: ['confirm-email', token],
    queryFn: () => confirmEmail(API_URL, token),
    enabled: token !== '',
    networkMode: 'always',
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (confirmation.isFetching) {
    return (
      <Screen tabTitle={TAB_TITLE}>
        <Message>Confirming your email…</Message>
      </Screen>
    );
  }

  if (confirmation.isError) {
    return (
      <Screen tabTitle={TAB_TITLE}>
        <Title>We couldn’t confirm your email</Title>
        <Message>Can’t reach CineZone. Check your connection.</Message>
        <Button label="Try again" onPress={() => void confirmation.refetch()} />
      </Screen>
    );
  }

  if (confirmation.data) {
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
      <Title>This link has expired or was already used.</Title>
      <Message>If you haven’t confirmed your email yet, sign up again to get a new link.</Message>
      <ButtonLink label="Create account" href="/sign-up" />
    </Screen>
  );
}
