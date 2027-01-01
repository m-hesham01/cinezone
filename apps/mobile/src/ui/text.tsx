import type { PropsWithChildren } from 'react';
import { StyleSheet, Text } from 'react-native';
import { colors } from './theme';

export function Title({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

/** Screen readers announce it when it changes. */
export function Message({
  children,
  isCentered = false,
}: PropsWithChildren<{ isCentered?: boolean }>) {
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.message, isCentered && styles.centered]}>
      {children}
    </Text>
  );
}

export function ErrorMessage({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 34, lineHeight: 40, fontWeight: '700' },
  message: { color: colors.softText, fontSize: 16, lineHeight: 24 },
  centered: { textAlign: 'center' },
  error: { color: colors.error, fontSize: 15, lineHeight: 22 },
});
