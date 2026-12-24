import Toast from 'react-native-toast-message';
import { api, getAccessToken, getAuthStatus, getErrorMessage, refreshSession, setAuthStatus } from '../api/client';
import { readRefreshToken } from '../api/refreshToken';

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

  let hadRefreshToken = true;
  try {
    hadRefreshToken = Boolean(await readRefreshToken());
  } catch {
    // Coś jest zapisane, tylko telefon nie potrafi tego teraz odczytać. To nie jest brak internetu.
    Toast.show({
      type: 'error',
      text1: 'Nie udało się odczytać sesji z telefonu',
      text2: 'Jeśli to się powtarza, wyloguj się i zaloguj.',
    });
  }
  const result = await refreshSession();

  if (result === 'expired' && hadRefreshToken) {
    Toast.show({ type: 'error', text1: 'Sesja wygasła', text2: 'Zaloguj się ponownie.' });
  } else if (result === 'failed') {
    // Bez odpowiedzi serwera nie wiadomo, czy sesja jest ważna, więc nikogo nie wylogowujemy.
    // Dalej próbuje src/hooks/useReconnect.ts.
    setAuthStatus('offline');
  }

  return result === 'ok';
}

let startupInProgress: Promise<boolean> | undefined;

/** Sprawdza przy starcie i po powrocie połączenia, czy użytkownik ma ważną sesję. */
export default function Startup(): Promise<boolean> {
  startupInProgress ??= validateSession().finally(() => {
    startupInProgress = undefined;
  });
  return startupInProgress;
}
