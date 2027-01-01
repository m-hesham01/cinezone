import { useQuery } from '@tanstack/react-query';
import Head from 'expo-router/head';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_URL } from '../src/api-url';
import { fetchHealth } from '../src/fetch-health';
import { ButtonLink } from '../src/ui/button';
import { useLaunchAnimation } from '../src/ui/launch-animation';
import { StackedLogo } from '../src/ui/logo';
import { Message } from '../src/ui/text';
import { colors, CONTENT_WIDTH, spacing } from '../src/ui/theme';

const REFRESH_MS = 5000;
const WIDE_WINDOW = 768;
/** On wide windows the button sits this far up, so it isn't lost at the bottom edge. */
const WIDE_BOTTOM = 0.24;

const DEGRADED = 'CineZone is having trouble. Please try again soon.';
const UNREACHABLE = 'Can’t reach CineZone. Check your connection.';

/** What to tell people about the service. Nothing while all is well. */
function useTrouble(): string | undefined {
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

export default function HomeScreen() {
  const trouble = useTrouble();
  const animation = useLaunchAnimation();
  const { width, height } = useWindowDimensions();
  const paddingBottom = width >= WIDE_WINDOW ? height * WIDE_BOTTOM : spacing.large;

  return (
    <View style={styles.screen}>
      <Head>
        <title>CineZone</title>
      </Head>
      {/* Centred on the whole screen, as on the launch screen, so the logo doesn't jump. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.logo, animation.logo]}>
        <StackedLogo />
      </Animated.View>
      <SafeAreaView edges={['bottom']} style={[styles.bottom, { paddingBottom }]}>
        <Animated.View style={[styles.content, animation.content]}>
          {trouble !== undefined && <Message isCentered>{trouble}</Message>}
          <ButtonLink label="Create account" href="/sign-up" />
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  logo: { alignItems: 'center', justifyContent: 'center' },
  bottom: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: spacing.large },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, gap: spacing.medium },
});
