import { Stack } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import Toast from 'react-native-toast-message';
import { getAccountBlock, subscribeAccountBlock } from '../api/accountBlock';
import { setOnSessionExpired } from '../api/client';
import { OfflineScreen } from '../components/OfflineScreen';
import { checkAccount } from '../hooks/useAccountCheck';
import { useAuthBootstrap } from '../hooks/useAuthBootstrap';
import { useChatConnection } from '../hooks/useChat';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { useStackScreenOptions } from '../theme';

function showSessionExpired() {
  Toast.show({ type: 'error', text1: 'Sesja wygasła', text2: 'Zaloguj się ponownie.' });
}

export default function RootLayout() {
  const status = useAuthBootstrap();
  const screenOptions = useStackScreenOptions();
  const accountBlock = useSyncExternalStore(subscribeAccountBlock, getAccountBlock);

  const hasAccess = status === 'signedIn' && accountBlock === null;
  useChatConnection(hasAccess);
  usePushNotifications(status, hasAccess);

  // Zaraz po zalogowaniu (i po odtworzeniu sesji przy starcie) sprawdzamy, czy konto nie ma blokady.
  useEffect(() => {
    if (status === 'signedIn') void checkAccount({ force: true });
  }, [status]);

  useEffect(() => {
    setOnSessionExpired(showSessionExpired);
    return () => setOnSessionExpired(undefined);
  }, []);

  // Oba zestawy ekranów mają własny `index` pod adresem "/"; aktywny jest tylko ten, którego guard
  // jest spełniony. Po zmianie stanu logowania router sam zdejmuje niedostępne ekrany ze stosu,
  // więc zalogowany nie wróci do logowania (wstecz, deep link), a wylogowany nie zostanie w aplikacji.
  return (
    <>
      {/* Dopóki nie wiadomo, czy użytkownik jest zalogowany, widać splash. Przy starcie bez połączenia nie ma
          access tokenu i żaden ekran nic by nie wczytał, więc Stack też jeszcze nie powstaje. */}
      {status === 'offline' && <OfflineScreen />}
      {(status === 'signedIn' || status === 'signedOut') && <Stack screenOptions={screenOptions}>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)/index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/login/index" options={{ title: 'Logowanie' }} />
          <Stack.Screen name="(auth)/login/send-otp" options={{ title: 'Zresetuj hasło' }} />
          <Stack.Screen name="(auth)/login/verify-otp" options={{ title: 'Weryfikacja OTP' }} />
          <Stack.Screen name="(auth)/register/index" options={{ title: 'Rejestracja' }} />
          <Stack.Screen name="(auth)/register/otp" options={{ title: 'Weryfikacja OTP' }} />
        </Stack.Protected>

        {/* 403 z kodem blokującym (src/api/accountBlock.ts) zamienia zakładki na ekran danego kodu. */}
        <Stack.Protected guard={hasAccess}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="listing/add" options={{ title: 'Dodaj ogłoszenie' }} />
          <Stack.Screen name="listing/[id]" options={{ title: 'Ogłoszenie' }} />
          <Stack.Screen name="user/[userId]" options={{ title: 'Profil' }} />
          <Stack.Screen name="conversation/[id]" options={{ title: 'Rozmowa' }} />
          <Stack.Screen name="report" options={{ title: 'Zgłoś' }} />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedIn' && accountBlock?.code === 'ACCOUNT_NOT_CREATED'}>
          <Stack.Screen name="(account)/complete-profile" options={{ title: 'Uzupełnij profil' }} />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedIn' && accountBlock?.code === 'ACCOUNT_NOT_VERIFIED'}>
          <Stack.Screen name="(account)/not-verified" options={{ title: 'Weryfikacja konta' }} />
        </Stack.Protected>
      </Stack>}
      {/* Zawsze zamontowany, żeby pokazać też błędy ze startu aplikacji (src/hooks/start.ts). */}
      <Toast />
    </>
  );
}
