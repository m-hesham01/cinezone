import { TextField, type TextFieldProps } from './text-field';

export function EmailField(props: Omit<TextFieldProps, 'label'>) {
  return (
    <TextField
      label="Email"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      inputMode="email"
      {...props}
    />
  );
}
