import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { translate } from '@/i18n';
import { api, clearSession, getAccessToken, getAuthStatus, getSessionVersion } from './client';

/** Etykieta urządzenia widoczna na liście „Twoje urządzenia” (`null`: lista sama napisze „Nieznane urządzenie”). */
export function deviceInfo() {
  return {
    device_name: Device.deviceName || Device.modelName || null,
    device_type: Platform.OS,
  };
}

function showSignedOutLocally() {
  Toast.show({
    type: 'error',
    text1: translate('session.signedOutLocally'),
    text2: translate('session.signOutNotConfirmed'),
  });
}

let signingOut: { version: number; done: Promise<void> } | undefined;

/** Sesja wygasła w trakcie używania aplikacji (`setOnSessionExpired()` w src/app/_layout.tsx). */
export function showSessionExpired() {
  // Kto właśnie tapnął „Wyloguj się”, dostał to, czego chciał.
  if (signingOut) return;
  Toast.show({ type: 'error', text1: translate('session.expired'), text2: translate('session.signInAgain') });
}

/**
 * Unieważnia sesję na serwerze, wylogowuje z Google i czyści tokeny lokalnie.
 * `alreadyRevoked`: serwer sam unieważnił sesję (np. reset hasła), więc go nie pytamy.
 */
export function signOut({ alreadyRevoked = false } = {}): Promise<void> {
  const version = getSessionVersion();
  // Drugie tapnięcie, zanim serwer odpowie, zawiadomiłoby go drugi raz.
  if (signingOut?.version === version) return signingOut.done;
  const done = endSession(version, alreadyRevoked).finally(() => {
    if (signingOut?.done === done) signingOut = undefined;
  });
  signingOut = { version, done };
  return done;
}

async function endSession(version: number, alreadyRevoked: boolean) {
  // Na początku, a nie na końcu: spóźnione przeszkodziłoby następnej osobie w logowaniu przez Google.
  const forgettingGoogle = forgetGoogle();

  if (getAuthStatus() === 'offline') {
    // Bez access tokenu nie da się zawiadomić serwera. Czyścimy od razu, żeby próba połączenia, która
    // właśnie trwa, nie zalogowała z powrotem.
    showSignedOutLocally();
    await clearSession();
  } else if (!alreadyRevoked && getAccessToken()) {
    try {
      await api.delete('/api/auth/logout');
    } catch {
      // Inny numer: sesja w tym czasie wygasła i ta osoba jest już wylogowana.
      if (version === getSessionVersion()) showSignedOutLocally();
    }
  }

  await forgettingGoogle;
  // Zanim serwer odpowiedział, mógł się tu zalogować ktoś inny.
  if (version === getSessionVersion()) await clearSession();
}

async function forgetGoogle() {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Użytkownik nie był zalogowany przez Google albo Google Sign-In nie jest skonfigurowany.
  }
}
