import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications';
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';

import type { AuthStatus } from '@/api/client';
import { getConversationId, registerPush, subscribePushToken, unregisterPush } from '@/api/push';

/** `enabled` = zalogowany i bez blokady konta. Rejestruje telefon i otwiera rozmowę po dotknięciu powiadomienia. */
export function usePushNotifications(status: AuthStatus, enabled: boolean) {
  const response = useLastNotificationResponse();
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'signedOut') unregisterPush();
  }, [status]);

  useEffect(() => {
    if (!enabled) return;
    registerPush();
    const subscription = subscribePushToken();
    return () => subscription.remove();
  }, [enabled]);

  // Dotknięcie mogło uruchomić aplikację, więc czeka, aż będzie wiadomo, że użytkownik ma dostęp do rozmów.
  useEffect(() => {
    if (!enabled || !response) return;
    const id = getConversationId(response.notification);
    clearLastNotificationResponse();
    if (id && pathname !== `/conversation/${id}`) router.push({ pathname: '/conversation/[id]', params: { id } });
  }, [enabled, response, pathname]);
}
