import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { translate } from '@/i18n';
import { api, clearSession, getAccessToken } from './client';

/** Etykieta urządzenia widoczna na liście „Twoje urządzenia” (`null`: lista sama napisze „Nieznane urządzenie”). */
export function deviceInfo() {
  return {
    device_name: Device.deviceName || Device.modelName || null,
    device_type: Platform.OS,
  };
}

/**
 * Unieważnia sesję na serwerze, wylogowuje z Google i czyści tokeny lokalnie.
 * `alreadyRevoked`: serwer sam unieważnił sesję (np. reset hasła), więc go nie pytamy.
 */
export async function signOut({ alreadyRevoked = false } = {}) {
  try {
    if (!alreadyRevoked && getAccessToken()) await api.delete('/api/auth/logout');
  } catch {
    // Bez tokenu sesja właśnie wygasła: interceptor już pokazał komunikat.
    if (getAccessToken()) {
      Toast.show({
        type: 'error',
        text1: translate('session.signedOutLocally'),
        text2: translate('session.signOutNotConfirmed'),
      });
    }
  }

  try {
    await GoogleSignin.signOut();
  } catch {
    // Użytkownik nie był zalogowany przez Google albo Google Sign-In nie jest skonfigurowany.
  }

  await clearSession();
}
