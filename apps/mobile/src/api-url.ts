import Constants from 'expo-constants';

const GATEWAY_PORT = 4000;

/**
 * A phone can't reach the computer through "localhost", so in development the gateway is assumed to
 * run on the same machine as the Expo dev server. Builds set EXPO_PUBLIC_API_URL instead. An empty value
 * means the address the page came from.
 */
function findApiUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
  if (configuredUrl !== undefined) return configuredUrl;

  const devServerHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  const devUrl = `http://${devServerHost}:${GATEWAY_PORT}`;
  return devUrl;
}

export const API_URL = findApiUrl();
