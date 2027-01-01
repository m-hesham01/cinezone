type Clipboard = Pick<globalThis.Clipboard, 'readText'>;

/** Only browsers have one, and only over HTTPS. Phones have their own Paste menu in the app. */
const clipboard: Clipboard | undefined = globalThis.navigator?.clipboard;

export const canPaste = clipboard !== undefined;

/** Call it straight from a tap: browsers refuse otherwise. Null when the person said no. */
export async function readClipboard(): Promise<string | null> {
  try {
    const text = await clipboard?.readText();
    return text ?? null;
  } catch {
    return null;
  }
}
