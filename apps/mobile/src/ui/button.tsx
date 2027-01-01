import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { fonts } from './fonts';
import { colors, CORNER, spacing } from './theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  isBusy?: boolean;
  /** For a button that can't be used yet. Its label should say why. */
  isDisabled?: boolean;
  /** For the less important choice on a screen. */
  isQuiet?: boolean;
}

export function Button({
  label,
  onPress,
  isBusy = false,
  isDisabled = false,
  isQuiet = false,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: isBusy, disabled: isBusy || isDisabled }}
      disabled={isBusy || isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isQuiet && styles.quiet,
        (pressed || isBusy) && styles.dimmed,
      ]}
    >
      <Text
        style={[styles.label, isQuiet && styles.quietLabel, isDisabled && styles.disabledLabel]}
      >
        {label}
      </Text>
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
  quiet: { backgroundColor: 'transparent' },
  quietLabel: { color: colors.accent },
  disabledLabel: { color: colors.softText },
  dimmed: { opacity: 0.7 },
  label: { color: colors.onAccent, fontFamily: fonts.button, fontSize: 16, textAlign: 'center' },
});
