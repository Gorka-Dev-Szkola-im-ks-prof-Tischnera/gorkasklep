import { useCallback, useEffect, useRef, useState } from 'react';

import { getAuthStatus, getErrorMessage, startSession } from '@/api/client';
import { GorkaError, loginWithGorka, resumeGorkaLogin, type Tokens } from '@/auth/gorkaapi';
import { forgetGorkaAttempt } from '@/auth/gorkaAttempt';
import { useGorkaReturn } from '@/hooks/useGorkaReturn';
import { translate } from '@/i18n';

/**
 * Stan przycisku „Zaloguj przez GorkaAPI”. Po udanym logowaniu `startSession()` ustawia status
 * `signedIn`, a Stack.Protected w src/app/_layout.tsx sam przełącza na zakładki i sprawdza /api/user/me.
 */
export function useGorkaAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // Blokada synchroniczna: dwa szybkie tapnięcia nie mogą otworzyć dwóch logowań.
  const inProgress = useRef(false);

  const run = useCallback(async (getTokens: () => Promise<Tokens | null>): Promise<boolean> => {
    if (inProgress.current) return false;
    inProgress.current = true;
    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      return await startSession(getTokens); // `null`: użytkownik wrócił z przeglądarki bez kodu
    } catch (err) {
      if (err instanceof GorkaError) {
        if (err.isInfo) setInfo(err.message);
        else setError(err.message);
      } else {
        setError(getErrorMessage(err, translate('gorka.signInFailed')));
      }
      return false;
    } finally {
      inProgress.current = false;
      setIsLoading(false);
    }
  }, []);

  const signIn = useCallback(() => run(loginWithGorka), [run]);
  useGorkaReturn(useCallback((url) => void run(() => resumeGorkaLogin(url)), [run]));

  // Kto w międzyczasie zalogował się inaczej, tego spóźniony link nie może już przelogować. Ekran zamknięty
  // przez system (status bez zmian) nie kończy próby.
  useEffect(
    () => () => {
      if (getAuthStatus() === 'signedIn') void forgetGorkaAttempt();
    },
    [],
  );

  return { signIn, isLoading, error, info };
}
