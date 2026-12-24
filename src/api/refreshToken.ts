import * as SecureStore from 'expo-secure-store';

const refreshTokenKey = 'refresh_token';
const legacyRefreshTokenKey = 'refreshToken';

// Token, którego nie udało się zapisać. Serwer nie przyjmie już tego, który został w SecureStore, więc do
// zamknięcia aplikacji (albo do udanego zapisu następnego) obowiązuje ten.
let unsavedToken: string | null = null;

export async function readRefreshToken() {
  if (unsavedToken) return unsavedToken;
  const token = await SecureStore.getItemAsync(refreshTokenKey);
  if (token) return token;

  const legacyToken = await SecureStore.getItemAsync(legacyRefreshTokenKey);
  if (legacyToken) await saveRefreshToken(legacyToken);
  return legacyToken;
}

export async function saveRefreshToken(token: string) {
  unsavedToken = token;
  await SecureStore.setItemAsync(refreshTokenKey, token);
  unsavedToken = null;
  await SecureStore.deleteItemAsync(legacyRefreshTokenKey);
}

export async function clearRefreshToken() {
  unsavedToken = null;
  await SecureStore.deleteItemAsync(legacyRefreshTokenKey);
  await SecureStore.deleteItemAsync(refreshTokenKey);
}
