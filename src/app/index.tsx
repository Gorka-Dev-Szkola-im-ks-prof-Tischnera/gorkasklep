import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import Startup from '../hooks/start';
import Menu from '../ui/HomeLock';
import HomeUnlock from '../ui/HomeUnlock';

void SplashScreen.preventAutoHideAsync().catch(console.warn);

export default function Index() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const result = await Startup();
        console.log('Startup complete:', result);

        if (active) {
          setIsAuthenticated(result);
        }
      } catch (error) {
        console.error('Startup failed:', error);

        if (active) {
          setIsAuthenticated(false);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated === null) return;

    async function hideSplash() {
      try {
        await SplashScreen.hideAsync();
        console.log('Splash został ukryty');
      } catch (error) {
        console.error('Nie udało się ukryć splasha:', error);
      }
    }

    void hideSplash();
  }, [isAuthenticated]);

  if (isAuthenticated === null) {
    return null;
  }

  return (
    isAuthenticated ? <HomeUnlock /> : <Menu />
  );
}