import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useSyncExternalStore } from 'react';

import { getAuthStatus, setAuthStatus, subscribeAuth } from '../api/client';
import Startup from '../hooks/start';
import Menu from '../ui/HomeLock';
import HomeUnlock from '../ui/HomeUnlock';

void SplashScreen.preventAutoHideAsync().catch(console.warn);

export default function Index() {
  // Ekran reaguje na zalogowanie/wylogowanie, nie trzeba go ponownie montować.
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

  if (status === 'unknown') return null;
  return status === 'signedIn' ? <HomeUnlock /> : <Menu />;
}
