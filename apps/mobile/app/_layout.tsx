import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFontsReady } from '../src/ui/fonts';
import { HeaderLogo } from '../src/ui/logo';
import { colors } from '../src/ui/theme';

const queryClient = new QueryClient();

export default function RootLayout() {
  const areFontsReady = useFontsReady();
  if (!areFontsReady) return null;

  return (
    <QueryClientProvider client={queryClient}>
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
    </QueryClientProvider>
  );
}
