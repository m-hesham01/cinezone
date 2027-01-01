import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';
import { fonts } from './fonts';
import { ErrorMessage } from './text';
import { colors, CORNER, spacing } from './theme';

const BOX_HEIGHT = 60;
const INPUT_FONT_SIZE = 16;
/** Squeezes the clear digits together at the start of the first box, about a pixel each. */
const SQUEEZED = -8;

/** Only for browsers, so React Native's types don't know them. The next box shows the focus. */
const WEB_STYLE = { caretColor: colors.field, outlineStyle: 'none' } as unknown as TextStyle;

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
 *
 * Safari on iPhones hangs its Paste menu on the cursor, and shows none when the cursor is clear or out
 * of sight. So it stays inside the first box, in the colour of the box.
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
          selectionColor={colors.field}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[styles.input, WEB_STYLE]}
        />
      </View>
      {error !== undefined && <ErrorMessage>{error}</ErrorMessage>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.small },
  label: { color: colors.text, fontFamily: fonts.label, fontSize: 15 },
  row: { flexDirection: 'row', gap: spacing.small },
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
  // Its digits take almost no room, so a tap on any box lands after the last one.
  input: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    padding: 0,
    paddingLeft: spacing.small,
    backgroundColor: 'transparent',
    color: 'transparent',
    fontSize: INPUT_FONT_SIZE,
    letterSpacing: SQUEEZED,
    // As tall as the boxes: on Macs, a click above the text would land before the first digit.
    lineHeight: BOX_HEIGHT,
  },
});
