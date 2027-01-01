import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { fonts } from './fonts';
import { ErrorMessage } from './text';
import { colors, CORNER, spacing } from './theme';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  /** Sits inside the field, at its end. */
  trailing?: ReactNode;
}

export function TextField({ label, error, trailing, ...input }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, error !== undefined && styles.invalid]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.softText}
          style={styles.input}
          {...input}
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
});
