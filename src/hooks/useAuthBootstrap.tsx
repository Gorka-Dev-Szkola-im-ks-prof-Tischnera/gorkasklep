import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useSyncExternalStore } from 'react';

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
      .catch((error) => {
        console.error('Startup failed:', error);
        setAuthStatus('signedOut');
      });
  }, []);

  useEffect(() => {
    if (status === 'unknown') return;
    SplashScreen.hideAsync().catch((error) => {
      console.error('Nie udało się ukryć splasha:', error);
    });
  }, [status]);

  return status;
}
