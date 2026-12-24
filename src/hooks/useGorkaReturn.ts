import * as Linking from 'expo-linking';
import { useEffect } from 'react';

import { gorkaRedirectUrl } from '@/auth/gorkaapi';

/**
 * Link powrotny z GorkaAPI, na który `openAuthSessionAsync` już nie czeka. Przestaje czekać, gdy tylko
 * aplikacja znów jest na wierzchu, więc wystarczy zajrzeć do niej w trakcie logowania (np. po hasło),
 * a potem dokończyć w przeglądarce. Drugi przypadek: Android zamknął w tym czasie aplikację i link
 * uruchamia ją od nowa. Zwykły powrót też tu trafia: `onReturn` ma go pominąć, gdy próba jeszcze trwa.
 */
export function useGorkaReturn(onReturn: (url: string) => void) {
  useEffect(() => {
    const handle = (url: string | null) => {
      if (url?.startsWith(gorkaRedirectUrl())) onReturn(url);
    };
    handle(Linking.getLinkingURL());
    const subscription = Linking.addEventListener('url', ({ url }) => handle(url));
    return () => subscription.remove();
  }, [onReturn]);
}
