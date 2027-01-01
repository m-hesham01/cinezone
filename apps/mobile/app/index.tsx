import { useQuery } from '@tanstack/react-query';
import { API_URL } from '../src/api-url';
import { fetchHealth } from '../src/fetch-health';
import { ButtonLink } from '../src/ui/button';
import { StackedLogo } from '../src/ui/logo';
import { Screen } from '../src/ui/screen';
import { Message } from '../src/ui/text';

const REFRESH_MS = 5000;

const MESSAGES = {
  checking: 'Checking CineZone…',
  ok: 'CineZone is up and running',
  degraded: 'CineZone is having trouble. Please try again soon.',
  unreachable: 'Can’t reach CineZone. Check your connection.',
};

export default function HomeScreen() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(API_URL, signal),
    refetchInterval: REFRESH_MS,
    retry: false,
  });

  const fallback = health.isPending ? 'checking' : 'unreachable';
  const state = health.isError ? 'unreachable' : (health.data?.status ?? fallback);

  return (
    <Screen tabTitle="CineZone">
      <StackedLogo />
      <Message isCentered>{MESSAGES[state]}</Message>
      <ButtonLink label="Create account" href="/sign-up" />
    </Screen>
  );
}
