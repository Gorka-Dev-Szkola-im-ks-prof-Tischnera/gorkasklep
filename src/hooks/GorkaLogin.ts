import { useCallback, useRef, useState } from 'react';

import { getErrorMessage, storeSession } from '@/api/client';
import { GorkaLoginError, loginWithGorka } from '@/auth/gorkaapi';

/**
 * Stan przycisku „Zaloguj przez GorkaAPI”. Po udanym logowaniu `storeSession()` ustawia status
 * `signedIn`, a Stack.Protected w src/app/_layout.tsx sam przełącza na zakładki i sprawdza /api/user/me.
 */
export function useGorkaAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // Blokada synchroniczna: dwa szybkie tapnięcia nie mogą otworzyć dwóch logowań.
  const inProgress = useRef(false);

  const signIn = useCallback(async (): Promise<boolean> => {
    if (inProgress.current) return false;
    inProgress.current = true;
    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      const tokens = await loginWithGorka();
      if (!tokens) return false; // użytkownik zamknął okno przeglądarki
      await storeSession(tokens);
      return true;
    } catch (err) {
      if (err instanceof GorkaLoginError) {
        if (err.isInfo) setInfo(err.message);
        else setError(err.message);
      } else {
        console.error('GorkaAPI Auth:', err);
        setError(getErrorMessage(err, 'Nie udało się zalogować przez GorkaAPI. Spróbuj ponownie.'));
      }
      return false;
    } finally {
      inProgress.current = false;
      setIsLoading(false);
    }
  }, []);

  return { signIn, isLoading, error, info };
}
