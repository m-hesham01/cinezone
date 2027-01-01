import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { fonts } from './fonts';
import { colors, CORNER, spacing } from './theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  isBusy?: boolean;
}

export function Button({ label, onPress, isBusy = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: isBusy, disabled: isBusy }}
      disabled={isBusy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || isBusy) && styles.dimmed]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

/** Looks like a button but goes to another screen, so browsers treat it as a link. */
export function ButtonLink({ label, href }: { label: string; href: Href }) {
  return (
    <Link href={href} style={[styles.button, styles.label]}>
      {label}
    </Link>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.accent,
    borderRadius: CORNER,
    overflow: 'hidden',
    padding: spacing.medium,
  },
  dimmed: { opacity: 0.7 },
  label: { color: colors.onAccent, fontFamily: fonts.button, fontSize: 16, textAlign: 'center' },
});
