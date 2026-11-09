import { setAccessToken } from '@/api/client';
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import * as SecureStore from 'expo-secure-store';
import { clearRefreshToken, saveRefreshToken } from '../api/refreshToken';
import { useCallback, useState } from 'react';

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

if (!GOOGLE_WEB_CLIENT_ID) {
  throw new Error('Brak EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
}

GoogleSignin.configure({
  webClientId: GOOGLE_WEB_CLIENT_ID,
});

type AuthResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
};

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = useCallback(async (): Promise<boolean> => {
    if (isLoading) return false;

    setIsLoading(true);
    setError(null);

    try {
      if (!API_URL) {
        throw new Error('Brak EXPO_PUBLIC_API_URL');
      }

      await GoogleSignin.hasPlayServices();

      const result = await GoogleSignin.signIn();

      if (!isSuccessResponse(result)) {
        return false;
      }

      const idToken = result.data.idToken;

      if (!idToken) {
        throw new Error('Google nie zwróciło ID Token');
      }

      const response = await fetch(
        `${API_URL}/api/auth/google`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id_token: idToken,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Błąd autoryzacji FastAPI: ${response.status}`
        );
      }

      const data: AuthResponse = await response.json();
      
      


      if (!data.access_token || !data.refresh_token) {
        throw new Error('Backend nie zwrócił wymaganych tokenów');
      }

      await saveRefreshToken(data.refresh_token);
      setAccessToken(data.access_token);

      return true;
    } catch (err) {
      if (isErrorWithCode(err)) {
        if (err.code === statusCodes.SIGN_IN_CANCELLED) {
          return false;
        }

        if (err.code === statusCodes.IN_PROGRESS) {
          setError('Logowanie już trwa');
          return false;
        }

        if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setError('Usługi Google Play są niedostępne');
          return false;
        }
      }

      const message =
        err instanceof Error
          ? err.message
          : 'Nieznany błąd logowania';

      setError(message);
      console.error('Google Auth:', err);

      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync('access_token');
    await clearRefreshToken();

    // Unieważnienie refresh tokenu w FastAPI
    // należy wykonać przed usunięciem tokenów.

    await GoogleSignin.signOut();
  }, []);

  return {
    signIn,
    signOut,
    isLoading,
    error,
  };
}
