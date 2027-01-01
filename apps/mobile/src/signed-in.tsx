import { Screen } from './ui/screen';
import { Message, Title } from './ui/text';

/** Where signing in leads until there are movies to show. */
export function SignedIn({ title = 'You’re signed in' }: { title?: string }) {
  return (
    <Screen tabTitle="CineZone">
      <Title>{title}</Title>
      <Message>Movies and showtimes are coming soon.</Message>
    </Screen>
  );
}
