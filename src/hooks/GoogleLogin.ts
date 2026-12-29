import { isAxiosError } from 'axios';
import { useCallback, useRef, useState } from 'react';
import { translate } from '@/i18n';
import { api, startSession } from '../api/client';
import { deviceInfo } from '../api/session';
import { forgetGoogleAccount, getGoogleErrorMessage, getGoogleIdToken } from '../auth/google';

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Blokada synchroniczna: drugie tapnięcie przerwałoby pierwsze i zostawiło komunikat „Logowanie już trwa”.
  const inProgress = useRef(false);

  const signIn = useCallback(async (): Promise<boolean> => {
    if (inProgress.current) return false;
    inProgress.current = true;
    setIsLoading(true);
    setError(null);

    try {
      return await startSession(async () => {
        const idToken = await getGoogleIdToken();
        if (!idToken) return null; // użytkownik anulował

        const response = await api.post('/api/auth/google', {
          id_token: idToken,
          ...deviceInfo(),
        });
        return response.data;
      });
    } catch (err) {
      // Serwer nie przyjął tego konta Google (np. zajęty adres). Bez tego każda następna próba po cichu
      // wzięłaby znowu to samo i nie dałoby się wybrać innego.
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status && status < 500) await forgetGoogleAccount();
      setError(getGoogleErrorMessage(err, translate('google.signInFailed')));
      return false;
    } finally {
      inProgress.current = false;
      setIsLoading(false);
    }
  }, []);

  return { signIn, isLoading, error };
}
