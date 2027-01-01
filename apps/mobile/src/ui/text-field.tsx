import { useState, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { fonts } from './fonts';
import { ErrorMessage } from './text';
import { colors, CORNER, spacing } from './theme';

const isInBrowser = Platform.OS === 'web';
/** Only for browsers, so React Native's types don't know it. The whole box shows the focus. */
const NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  /** Sits inside the field, at its end. */
  trailing?: ReactNode;
}

export function TextField({ label, error, trailing, ...input }: TextFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isOutlined = isInBrowser && isFocused;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[styles.box, error !== undefined && styles.invalid, isOutlined && styles.outlined]}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.softText}
          style={[styles.input, isInBrowser && NO_OUTLINE]}
          {...input}
          onFocus={(event) => {
            setIsFocused(true);
            input.onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            input.onBlur?.(event);
          }}
        />
        {trailing}
      </View>
      {error !== undefined && <ErrorMessage>{error}</ErrorMessage>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.small },
  label: { color: colors.text, fontFamily: fonts.label, fontSize: 15 },
  box: {
    flexDirection: 'row',
    backgroundColor: colors.field,
    borderColor: colors.border,
    borderRadius: CORNER,
    borderWidth: 1,
  },
  // Phones zoom in on a focused field when its text is smaller than 16.
  input: {
    flex: 1,
    minWidth: 0,
    borderRadius: CORNER,
    color: colors.text,
    fontFamily: fonts.text,
    fontSize: 16,
    padding: 14,
  },
  invalid: { borderColor: colors.error },
  // The same as in reset.css, which outlines buttons and links.
  outlined: {
    outlineColor: colors.accent,
    outlineOffset: 2,
    outlineStyle: 'solid',
    outlineWidth: 2,
  },
});
