import { Antonio_700Bold } from '@expo-google-fonts/antonio/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { Platform } from 'react-native';

const FILES = { Antonio_700Bold, Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold };
const isWeb = Platform.OS === 'web';

/** Browsers take a list, and use the system's font until ours arrives. Phones take one name. */
function family(name: keyof typeof FILES): string {
  const result = isWeb ? `${name}, system-ui, sans-serif` : name;
  return result;
}

// Each weight is a file of its own, so styles pick one of these and never set fontWeight.
export const fonts = {
  title: family('Antonio_700Bold'),
  text: family('Figtree_400Regular'),
  label: family('Figtree_600SemiBold'),
  button: family('Figtree_700Bold'),
};

/** Phones wait for the fonts, which come with the app. If loading fails, the app still opens. */
export function useFontsReady(): boolean {
  const [isLoaded, error] = useFonts(FILES);
  const isReady = isWeb || isLoaded || error !== null;
  return isReady;
}
