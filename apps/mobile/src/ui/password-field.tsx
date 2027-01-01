import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { TextField, type TextFieldProps } from './text-field';
import { colors } from './theme';

const ICON_SIZE = 20;

/** Starts hidden. The eye shows what was typed, so people can check it before sending it. */
export function PasswordField(props: TextFieldProps) {
  const [isShown, setIsShown] = useState(false);

  const toggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isShown ? 'Hide password' : 'Show password'}
      onPress={() => setIsShown(!isShown)}
      style={styles.toggle}
    >
      <Feather name={isShown ? 'eye-off' : 'eye'} size={ICON_SIZE} color={colors.softText} />
    </Pressable>
  );

  return (
    <TextField
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!isShown}
      trailing={toggle}
    />
  );
}

const styles = StyleSheet.create({
  // Fills the end of the field, so it is easy to hit with a thumb.
  toggle: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
