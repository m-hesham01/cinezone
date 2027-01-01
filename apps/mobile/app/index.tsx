import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';
import { API_URL } from '../src/api-url';
import { fetchHealth } from '../src/fetch-health';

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
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        CineZone
      </Text>
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {MESSAGES[state]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontSize: 32, fontWeight: '700' },
  message: { fontSize: 16, textAlign: 'center' },
});
