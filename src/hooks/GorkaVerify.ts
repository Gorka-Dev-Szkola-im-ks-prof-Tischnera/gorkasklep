import { useCallback, useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { getAuthStatus, getErrorMessage } from '@/api/client';
import { setAccountBlock } from '@/api/accountBlock';
import { GorkaError, type GorkaVerifyResult, resumeGorkaVerify, verifyWithGorka } from '@/auth/gorkaapi';
import { checkAccount } from '@/hooks/useAccountCheck';
import { useGorkaReturn } from '@/hooks/useGorkaReturn';
import { translate } from '@/i18n';

/**
 * Podpinanie GorkaAPI: „Zweryfikuj przez GorkaAPI” na ekranach blokady konta i „Podepnij” w ustawieniach. Po sukcesie pokazuje
 * `message` z backendu i odpytuje /api/user/me. Przekierowanie robi guard w src/app/_layout.tsx:
 * `verified` / `admin` → 200 → zakładki; `uncreated_account` → 403 ACCOUNT_NOT_CREATED → profil.
 * `onResumed`: weryfikacja udała się spóźnionym linkiem, więc nikt nie czeka na wynik `verify()`.
 */
export function useGorkaVerify(onResumed?: () => void) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const inProgress = useRef(false);

  const run = useCallback(async (getResult: () => Promise<GorkaVerifyResult | null>): Promise<boolean> => {
    if (inProgress.current) return false;
    inProgress.current = true;
    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      const result = await getResult();
      if (!result) return false; // użytkownik wrócił z przeglądarki bez kodu

      if (result.message) Toast.show({ type: 'success', text1: result.message });
      // Stan konta znamy już z odpowiedzi, więc odblokowanie nie zależy od powodzenia /me.
      if (result.state === 'verified' || result.state === 'admin') setAccountBlock(null);
      await checkAccount({ force: true });
      return true;
    } catch (err) {
      // 401 bez możliwości odświeżenia: interceptor już wylogował i pokazał „Sesja wygasła”.
      if (getAuthStatus() !== 'signedIn') return false;

      if (err instanceof GorkaError) {
        if (err.isInfo) setInfo(err.message);
        else setError(err.message);
      } else {
        setError(getErrorMessage(err, translate('gorka.connectFailed')));
      }
      return false;
    } finally {
      inProgress.current = false;
      setIsLoading(false);
    }
  }, []);

  const verify = useCallback(() => run(verifyWithGorka), [run]);
  useGorkaReturn(
    useCallback(
      (url) => {
        void run(() => resumeGorkaVerify(url)).then((done) => done && onResumed?.());
      },
      [run, onResumed],
    ),
  );

  return { verify, isLoading, error, info };
}
