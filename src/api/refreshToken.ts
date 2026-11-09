import * as SecureStore from 'expo-secure-store';

const refreshTokenKey = 'refresh_token';
const legacyRefreshTokenKey = 'refreshToken';

export async function readRefreshToken() {
  const token = await SecureStore.getItemAsync(refreshTokenKey);
  if (token) return token;

  const legacyToken = await SecureStore.getItemAsync(legacyRefreshTokenKey);
  if (legacyToken) await saveRefreshToken(legacyToken);
  return legacyToken;
}

export async function saveRefreshToken(token: string) {
  await SecureStore.setItemAsync(refreshTokenKey, token);
  await SecureStore.deleteItemAsync(legacyRefreshTokenKey);
}

export async function clearRefreshToken() {
  await SecureStore.deleteItemAsync(legacyRefreshTokenKey);
  await SecureStore.deleteItemAsync(refreshTokenKey);
}
