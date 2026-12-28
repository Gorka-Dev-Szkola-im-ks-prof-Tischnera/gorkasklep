import { useCallback, useState } from 'react';
import { translate } from '@/i18n';
import { api, storeSession } from '../api/client';
import { deviceInfo } from '../api/session';
import { getGoogleErrorMessage, getGoogleIdToken } from '../auth/google';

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
      setError(getGoogleErrorMessage(err, translate('google.signInFailed')));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  return { signIn, isLoading, error };
}
