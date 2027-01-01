import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from './fonts';
import { colors, spacing } from './theme';

const BOX_SIZE = 22;
const ICON_SIZE = 16;

interface CheckboxProps {
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

/** The label belongs to it, so a tap on either one works. */
export function Checkbox({ label, isChecked, onChange }: CheckboxProps) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={isChecked}
      aria-label={label}
      onPress={() => onChange(!isChecked)}
      style={styles.row}
    >
      <View style={[styles.box, isChecked && styles.checkedBox]}>
        {isChecked && <Feather name="check" size={ICON_SIZE} color={colors.onAccent} />}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.small,
    paddingVertical: spacing.small,
  },
  box: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.softText,
    borderRadius: 6,
    borderWidth: 1,
  },
  checkedBox: { backgroundColor: colors.accent, borderColor: colors.accent },
  label: { color: colors.text, fontFamily: fonts.text, fontSize: 16 },
});
