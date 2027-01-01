import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { EntryProvider } from '../src/entry';
import { useFontsReady } from '../src/ui/fonts';
import { HeaderLogo } from '../src/ui/logo';
import { colors } from '../src/ui/theme';

const queryClient = new QueryClient();

// Keeps the launch screen until the fonts are ready.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const areFontsReady = useFontsReady();
  useEffect(() => {
    if (areFontsReady) SplashScreen.hide();
  }, [areFontsReady]);
  if (!areFontsReady) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <EntryProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerTitle: HeaderLogo,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'CineZone', headerShown: false }} />
        </Stack>
      </EntryProvider>
    </QueryClientProvider>
  );
}
