import Toast from 'react-native-toast-message';
import { translate } from '@/i18n';
import { api, getAccessToken, getAuthStatus, refreshSession } from '../api/client';
import { readRefreshToken } from '../api/refreshToken';

async function validateSession(): Promise<boolean> {
  if (getAccessToken()) {
    try {
      // Przy 401 interceptor w client.ts sam odświeży sesję i ponowi zapytanie.
      await api.get('/api/user/me');
      return true;
    } catch (error) {
      console.log('Walidacja access tokenu nie powiodła się:', error);
      return getAuthStatus() === 'signedIn' && Boolean(getAccessToken());
    }
  }

  const hadRefreshToken = Boolean(await readRefreshToken());
  const result = await refreshSession();

  if (result === 'expired' && hadRefreshToken) {
    Toast.show({ type: 'error', text1: translate('session.expired'), text2: translate('session.signInAgain') });
  } else if (result === 'failed') {
    Toast.show({ type: 'error', text1: translate('errors.offlineTitle'), text2: translate('common.tryLater') });
  }

  return result === 'ok';
}

let startupInProgress: Promise<boolean> | undefined;

/** Sprawdza przy starcie, czy użytkownik ma ważną sesję. */
export default function Startup(): Promise<boolean> {
  startupInProgress ??= validateSession().finally(() => {
    startupInProgress = undefined;
  });
  return startupInProgress;
}
