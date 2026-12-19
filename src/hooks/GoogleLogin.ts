import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { useCallback, useState } from 'react';
import { api, getErrorMessage, storeSession } from '../api/client';
import { deviceInfo } from '../api/session';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

let configured = false;

// Konfiguracja przy pierwszym użyciu: brak zmiennej nie wywala całej aplikacji na starcie.
function ensureConfigured() {
  if (configured) return;
  if (!GOOGLE_WEB_CLIENT_ID) {
    throw new Error('Logowanie przez Google jest niedostępne (brak EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID).');
  }
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  configured = true;
}

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = useCallback(async (): Promise<boolean> => {
    if (isLoading) return false;

    setIsLoading(true);
    setError(null);

    try {
      ensureConfigured();
      await GoogleSignin.hasPlayServices();

      const result = await GoogleSignin.signIn();
      if (!isSuccessResponse(result)) return false;

      const idToken = result.data.idToken;
      if (!idToken) throw new Error('Google nie zwróciło ID Token');

      const response = await api.post('/api/auth/google', {
        id_token: idToken,
        ...deviceInfo(),
      });
      await storeSession(response.data);
      return true;
    } catch (err) {
      if (isErrorWithCode(err)) {
        if (err.code === statusCodes.SIGN_IN_CANCELLED) return false;
        if (err.code === statusCodes.IN_PROGRESS) {
          setError('Logowanie już trwa');
          return false;
        }
        if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setError('Usługi Google Play są niedostępne');
          return false;
        }
      }

      console.error('Google Auth:', err);
      setError(getErrorMessage(err, 'Nie udało się zalogować przez Google'));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  return { signIn, isLoading, error };
}
