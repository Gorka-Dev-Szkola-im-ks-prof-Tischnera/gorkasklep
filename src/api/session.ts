import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { api, clearSession, getAccessToken, getAuthStatus } from './client';

/** Etykieta urządzenia widoczna na liście „Twoje urządzenia”. */
export function deviceInfo() {
  return {
    device_name: Device.deviceName || Device.modelName || 'Nieznane urządzenie',
    device_type: Platform.OS,
  };
}

function showSignedOutLocally() {
  Toast.show({
    type: 'error',
    text1: 'Wylogowano tylko w aplikacji',
    text2: 'Serwer nie potwierdził wylogowania.',
  });
}

/**
 * Unieważnia sesję na serwerze, wylogowuje z Google i czyści tokeny lokalnie.
 * `alreadyRevoked`: serwer sam unieważnił sesję (np. reset hasła), więc go nie pytamy.
 */
export async function signOut({ alreadyRevoked = false } = {}) {
  const offline = getAuthStatus() === 'offline';
  if (offline) {
    // Bez access tokenu nie da się zawiadomić serwera. Czyścimy od razu, żeby próba połączenia, która
    // właśnie trwa, nie zalogowała z powrotem.
    showSignedOutLocally();
    await clearSession();
  }

  try {
    if (!alreadyRevoked && getAccessToken()) await api.delete('/api/auth/logout');
  } catch {
    // Bez tokenu sesja właśnie wygasła: interceptor już pokazał komunikat.
    if (getAccessToken()) showSignedOutLocally();
  }

  try {
    await GoogleSignin.signOut();
  } catch {
    // Użytkownik nie był zalogowany przez Google albo Google Sign-In nie jest skonfigurowany.
  }

  if (!offline) await clearSession();
}
