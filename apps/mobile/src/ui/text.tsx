import type { PropsWithChildren } from 'react';
import { StyleSheet, Text } from 'react-native';
import { fonts } from './fonts';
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
  title: { color: colors.text, fontFamily: fonts.title, fontSize: 36, lineHeight: 46 },
  message: { color: colors.softText, fontFamily: fonts.text, fontSize: 16, lineHeight: 24 },
  centered: { textAlign: 'center' },
  error: { color: colors.error, fontFamily: fonts.text, fontSize: 15, lineHeight: 22 },
});
