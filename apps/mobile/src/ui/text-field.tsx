import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { fonts } from './fonts';
import { ErrorMessage } from './text';
import { colors, CORNER, spacing } from './theme';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function TextField({ label, error, ...input }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.softText}
        style={[styles.input, error !== undefined && styles.invalid]}
        {...input}
      />
      {error !== undefined && <ErrorMessage>{error}</ErrorMessage>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.small },
  label: { color: colors.text, fontFamily: fonts.label, fontSize: 15 },
  // Phones zoom in on a focused field when its text is smaller than 16.
  input: {
    backgroundColor: colors.field,
    borderColor: colors.border,
    borderRadius: CORNER,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fonts.text,
    fontSize: 16,
    padding: 14,
  },
  invalid: { borderColor: colors.error },
});
