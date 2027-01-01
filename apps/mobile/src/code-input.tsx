import { canPaste } from './clipboard';
import { CODE_LENGTH } from './code-entry';
import { formatSeconds } from './countdown';
import { Button } from './ui/button';
import { CodeField } from './ui/code-field';

interface CodeInputProps {
  code: string;
  mistake?: string;
  isBusy: boolean;
  onChange: (changed: string) => void;
  onPaste: () => void;
  onSubmit: () => void;
}

/** The boxes for an emailed code, with a button for those who copied it. */
export function CodeInput({ code, mistake, isBusy, onChange, onPaste, onSubmit }: CodeInputProps) {
  return (
    <>
      <CodeField
        label="Code"
        length={CODE_LENGTH}
        value={code}
        onChangeText={onChange}
        error={mistake}
        onSubmitEditing={onSubmit}
      />
      {canPaste && <Button label="Paste code" onPress={onPaste} isBusy={isBusy} isQuiet />}
    </>
  );
}

interface ResendButtonProps {
  waitSeconds: number;
  isBusy: boolean;
  onPress: () => void;
}

export function ResendButton({ waitSeconds, isBusy, onPress }: ResendButtonProps) {
  const isWaiting = waitSeconds > 0;
  const label = isWaiting ? `Resend code in ${formatSeconds(waitSeconds)}` : 'Resend code';
  return <Button label={label} onPress={onPress} isBusy={isBusy} isDisabled={isWaiting} isQuiet />;
}
