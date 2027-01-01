import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { fonts } from './fonts';
import { ErrorMessage } from './text';
import { colors, CORNER, spacing } from './theme';

const BOX_HEIGHT = 60;
/** Wider than a whole code, so its digits always stay out of sight. */
const HIDDEN_WIDTH = 120;

interface CodeFieldProps {
  label: string;
  length: number;
  value: string;
  onChangeText: (text: string) => void;
  onSubmitEditing: () => void;
  error?: string;
}

/**
 * One box per digit, drawn behind a single clear field. With one field, pasting, deleting, screen
 * readers and the code a phone suggests from an email all work as usual.
 */
export function CodeField({ label, length, value, error, ...input }: CodeFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const next = Math.min(value.length, length - 1);
  const positions = Array.from({ length }, (_, position) => position);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {positions.map((position) => (
          <View
            key={position}
            aria-hidden
            style={[
              styles.box,
              error !== undefined && styles.invalid,
              isFocused && position === next && styles.next,
            ]}
          >
            <Text style={styles.digit}>{value[position] ?? ''}</Text>
          </View>
        ))}
        <TextInput
          {...input}
          accessibilityLabel={label}
          value={value}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          caretHidden
          selectionColor="transparent"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={styles.input}
        />
      </View>
      {error !== undefined && <ErrorMessage>{error}</ErrorMessage>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.small },
  label: { color: colors.text, fontFamily: fonts.label, fontSize: 15 },
  row: { flexDirection: 'row', gap: spacing.small, overflow: 'hidden' },
  box: {
    flex: 1,
    height: BOX_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.field,
    borderColor: colors.border,
    borderRadius: CORNER,
    borderWidth: 1,
  },
  invalid: { borderColor: colors.error },
  next: { borderColor: colors.accent, borderWidth: 2 },
  digit: { color: colors.text, fontFamily: fonts.label, fontSize: 24 },
  // Starts left of the boxes, so a tap on any of them lands after the last digit.
  input: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -HIDDEN_WIDTH,
    right: 0,
    padding: 0,
    backgroundColor: 'transparent',
    color: 'transparent',
    fontSize: 16,
    // As tall as the boxes: on Macs, a click above the text would land before the first digit.
    lineHeight: BOX_HEIGHT,
    outlineWidth: 0,
  },
});
