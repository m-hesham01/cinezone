import { useQuery } from '@tanstack/react-query';
import { API_URL } from './api-url';
import { fetchHealth } from './fetch-health';

const REFRESH_MS = 5000;
const DEGRADED = 'CineZone is having trouble. Please try again soon.';
export const UNREACHABLE = 'Can’t reach CineZone. Check your connection.';

/** What to tell people about the service. Nothing while all is well. */
export function useTrouble(): string | undefined {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(API_URL, signal),
    refetchInterval: REFRESH_MS,
    retry: false,
  });
  if (health.isError) return UNREACHABLE;

  const trouble = health.data?.status === 'degraded' ? DEGRADED : undefined;
  return trouble;
}
