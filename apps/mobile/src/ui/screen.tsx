import Head from 'expo-router/head';
import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, CONTENT_WIDTH, spacing } from './theme';

interface ScreenProps {
  /** What browsers show on the tab. */
  tabTitle: string;
}

/** Keeps content readable on wide windows and clear of notches and the keyboard. */
export function Screen({ tabTitle, children }: PropsWithChildren<ScreenProps>) {
  return (
    <SafeAreaView style={styles.screen}>
      <Head>
        <title>{tabTitle}</title>
      </Head>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.large },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, gap: spacing.medium },
});
