import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useSyncExternalStore } from 'react';
import Toast from 'react-native-toast-message';

import { translate } from '@/i18n';
import { type AuthStatus, getAuthStatus, setAuthStatus, subscribeAuth } from '../api/client';
import Startup from './start';

void SplashScreen.preventAutoHideAsync().catch(console.warn);

/**
 * Stan logowania dla src/app/_layout.tsx. Przy pierwszym uruchomieniu sprawdza sesję
 * (refresh token), a splash znika dopiero, gdy wiadomo, który zestaw ekranów pokazać.
 */
export function useAuthBootstrap(): AuthStatus {
  const status = useSyncExternalStore(subscribeAuth, getAuthStatus);

  useEffect(() => {
    if (getAuthStatus() !== 'unknown') return;

    Startup()
      .then((ok) => {
        if (!ok && getAuthStatus() === 'unknown') setAuthStatus('signedOut');
      })
      .catch(() => {
        Toast.show({ type: 'error', text1: translate('session.restoreFailed'), text2: translate('session.signInAgain') });
        setAuthStatus('signedOut');
      });
  }, []);

  useEffect(() => {
    if (status === 'unknown') return;
    // Błąd oznacza, że splash jest już ukryty: użytkownik nie ma tu nic do zrobienia.
    SplashScreen.hideAsync().catch(() => undefined);
  }, [status]);

  return status;
}
