import { createContext, use, useState, type PropsWithChildren } from 'react';

/** Why someone was sent from one screen to the other. */
type Redirect = 'no-account' | 'email-taken';

function useEntryState() {
  const [email, setEmailOnly] = useState('');
  const [redirect, setRedirect] = useState<Redirect>();

  // The reason was about the old email.
  const setEmail = (changed: string) => {
    setEmailOnly(changed);
    setRedirect(undefined);
  };
  return { email, redirect, setEmail, setRedirect };
}

const EntryContext = createContext<ReturnType<typeof useEntryState> | null>(null);

/**
 * Lets signing in and signing up share the email, so nobody types it twice. It is kept here and not
 * in the address, which browsers save in their history.
 */
export function EntryProvider({ children }: PropsWithChildren) {
  const entry = useEntryState();
  return <EntryContext value={entry}>{children}</EntryContext>;
}

export function useEntry() {
  const entry = use(EntryContext);
  if (!entry) throw new Error('useEntry needs an EntryProvider around it');
  return entry;
}
