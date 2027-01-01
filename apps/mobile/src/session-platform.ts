import * as SecureStore from 'expo-secure-store';
import { createLock } from './lock';
import type { SessionPlatform } from './sessions';

const KEY = 'refresh-token';
// Keeps it out of backups, so a session never moves to another phone.
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** Phones keep the refresh token themselves, in the Keychain or Keystore. */
export const sessionPlatform: SessionPlatform = {
  lock: createLock(),
  tokenStore: {
    read: () => SecureStore.getItemAsync(KEY, OPTIONS),
    save: (token) => SecureStore.setItemAsync(KEY, token, OPTIONS),
    clear: () => SecureStore.deleteItemAsync(KEY, OPTIONS),
  },
};
