import Toast from 'react-native-toast-message';
import { translate } from '@/i18n';
import { api, getAccessToken, getAuthStatus, getErrorMessage, refreshSession, setOffline } from '../api/client';
import { readRefreshToken } from '../api/refreshToken';

/** Dłużej nie trzymamy splasha: wygląda jak zawieszona aplikacja. */
const SPLASH_LIMIT_MS = 5_000;

async function validateSession(): Promise<boolean> {
  if (getAccessToken()) {
    try {
      // Przy 401 interceptor w client.ts sam odświeży sesję i ponowi zapytanie.
      await api.get('/api/user/me');
      return true;
    } catch (error) {
      console.log('Walidacja access tokenu nie powiodła się:', getErrorMessage(error, 'błąd'));
      return getAuthStatus() === 'signedIn' && Boolean(getAccessToken());
    }
  }

  // Odświeżenia nie przerywamy (REFRESH_TIMEOUT_MS), tylko pokazujemy, co się dzieje.
  const slow = setTimeout(() => {
    if (getAuthStatus() === 'unknown') setOffline('connecting');
  }, SPLASH_LIMIT_MS);

  try {
    const hadRefreshToken = Boolean(await readRefreshToken());
    const result = await refreshSession();

    if (result === 'expired' && hadRefreshToken) {
      Toast.show({ type: 'error', text1: translate('session.expired'), text2: translate('session.signInAgain') });
    } else if (result === 'failed') {
      // Bez odpowiedzi serwera nie wiadomo, czy sesja jest ważna, więc nikogo nie wylogowujemy.
      // Dalej próbuje src/hooks/useReconnect.ts.
      setOffline('noConnection');
    }
    return result === 'ok';
  } catch {
    // SecureStore: coś jest zapisane, tylko telefon nie potrafi tego teraz odczytać. To nie jest brak internetu.
    setOffline('storage');
    return false;
  } finally {
    clearTimeout(slow);
  }
}

let startupInProgress: Promise<boolean> | undefined;

/** Sprawdza przy starcie i po powrocie połączenia, czy użytkownik ma ważną sesję. */
export default function Startup(): Promise<boolean> {
  startupInProgress ??= validateSession().finally(() => {
    startupInProgress = undefined;
  });
  return startupInProgress;
}
