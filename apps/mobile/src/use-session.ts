import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_URL } from './api-url';
import { useEntry } from './entry';
import { sessionPlatform } from './session-platform';
import { Sessions } from './sessions';

export const sessions = new Sessions(API_URL, sessionPlatform);

const KEY = ['session'];
const RETRY_MS = 5000;

/** Whether someone is signed in on this device. Checked once, when the app opens. */
export function useSession() {
  const { data, isFetched } = useQuery({
    queryKey: KEY,
    queryFn: () => sessions.restore(),
    networkMode: 'always',
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    // Without an answer people see the sign-in form, until CineZone can be reached again.
    refetchInterval: ({ state }) => (state.status === 'error' ? RETRY_MS : false),
  });
  const isSignedIn = data === 'signed-in';
  return { isChecked: isFetched, isSignedIn };
}

/** Call it after signing in, so every screen knows. */
export function useMarkSignedIn() {
  const queryClient = useQueryClient();
  const markSignedIn = () => queryClient.setQueryData(KEY, 'signed-in');
  return markSignedIn;
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const { setEmail } = useEntry();
  const signOut = useMutation({
    mutationFn: () => sessions.signOut(),
    networkMode: 'always',
    onSuccess: () => {
      // The next person on a shared computer shouldn't find it filled in.
      setEmail('');
      queryClient.setQueryData(KEY, 'signed-out');
    },
  });
  return signOut;
}
