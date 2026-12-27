import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

import { getErrorMessage } from '@/api/client';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
// Osobny klient OAuth typu iOS; app.config.js rejestruje z niego schemat URL powrotu.
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let configured = false;

// Konfiguracja przy pierwszym użyciu: brak zmiennej nie wywala całej aplikacji na starcie.
function ensureConfigured() {
  if (configured) return;
  if (!GOOGLE_WEB_CLIENT_ID) {
    throw new Error('Logowanie przez Google jest niedostępne (brak EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID).');
  }
  if (Platform.OS === 'ios' && !GOOGLE_IOS_CLIENT_ID) {
    throw new Error('Logowanie przez Google nie jest jeszcze dostępne na iPhonie (brak EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID).');
  }
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: GOOGLE_IOS_CLIENT_ID });
  configured = true;
}

/**
 * Otwiera okno Google i zwraca ID token albo `null`, gdy użytkownik anulował.
 * `chooseAccount`: zawsze pokazuje wybór konta, zamiast po cichu brać ostatnio używane.
 */
export async function getGoogleIdToken({ chooseAccount = false } = {}): Promise<string | null> {
  ensureConfigured();
  await GoogleSignin.hasPlayServices();
  if (chooseAccount) await GoogleSignin.signOut();

  try {
    const result = await GoogleSignin.signIn();
    if (!isSuccessResponse(result)) return null;
    if (!result.data.idToken) throw new Error('Google nie zwróciło ID Token');
    return result.data.idToken;
  } catch (err) {
    if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw err;
  }
}

/** Zapomina ostatnio używane konto Google na tym urządzeniu. Nie dotyka naszej sesji. */
export async function forgetGoogleAccount(): Promise<void> {
  try {
    ensureConfigured();
    await GoogleSignin.signOut();
  } catch {
    // Google Sign-In nie jest skonfigurowany albo nikt nie był zalogowany.
  }
}

export function getGoogleErrorMessage(error: unknown, fallback: string): string {
  if (isErrorWithCode(error)) {
    if (error.code === statusCodes.IN_PROGRESS) return 'Logowanie już trwa';
    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return 'Usługi Google Play są niedostępne';
  }
  return getErrorMessage(error, fallback);
}
