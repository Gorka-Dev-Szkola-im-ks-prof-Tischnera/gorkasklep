import { isAxiosError } from 'axios';
import { useCallback, useState } from 'react';
import { api, storeSession } from '../api/client';
import { deviceInfo } from '../api/session';
import { forgetGoogleAccount, getGoogleErrorMessage, getGoogleIdToken } from '../auth/google';

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = useCallback(async (): Promise<boolean> => {
    if (isLoading) return false;

    setIsLoading(true);
    setError(null);

    try {
      const idToken = await getGoogleIdToken();
      if (!idToken) return false; // użytkownik anulował

      const response = await api.post('/api/auth/google', {
        id_token: idToken,
        ...deviceInfo(),
      });
      await storeSession(response.data);
      return true;
    } catch (err) {
      // Serwer nie przyjął tego konta Google (np. zajęty adres). Bez tego każda następna próba po cichu
      // wzięłaby znowu to samo i nie dałoby się wybrać innego.
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status && status < 500) await forgetGoogleAccount();
      setError(getGoogleErrorMessage(err, 'Nie udało się zalogować przez Google'));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  return { signIn, isLoading, error };
}
