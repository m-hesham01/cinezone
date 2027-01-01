import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { EntryProvider } from '../src/entry';
import { useFontsReady } from '../src/ui/fonts';
import { HeaderLogo } from '../src/ui/logo';
import { colors } from '../src/ui/theme';
import { useSession } from '../src/use-session';

const queryClient = new QueryClient();

// Keeps the launch screen until there is something to show.
void SplashScreen.preventAutoHideAsync();

const SCREEN_OPTIONS = {
  headerTitle: HeaderLogo,
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
};

/** Waits for the session too, so nobody who is signed in sees the sign-in screen flash by. */
function Screens() {
  const areFontsReady = useFontsReady();
  const { isChecked, isSignedIn } = useSession();
  const isReady = areFontsReady && isChecked;
  useEffect(() => {
    if (isReady) SplashScreen.hide();
  }, [isReady]);
  if (!isReady) return null;

  return (
    <Stack screenOptions={SCREEN_OPTIONS}>
      <Stack.Screen name="index" options={{ title: 'CineZone', headerShown: false }} />
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <EntryProvider>
        <StatusBar style="light" />
        <Screens />
      </EntryProvider>
    </QueryClientProvider>
  );
}
