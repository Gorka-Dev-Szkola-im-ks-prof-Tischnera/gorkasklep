import { Stack } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import Toast from 'react-native-toast-message';
import { getAuthStatus, setOnSessionExpired, subscribeAuth } from '../api/client';
import { useAppTheme } from '../theme';

function showSessionExpired() {
  Toast.show({ type: 'error', text1: 'Sesja wygasła', text2: 'Zaloguj się ponownie.' });
}

export default function RootLayout() {
  const { colors } = useAppTheme();
  const status = useSyncExternalStore(subscribeAuth, getAuthStatus);

  useEffect(() => {
    setOnSessionExpired(showSessionExpired);
    return () => setOnSessionExpired(undefined);
  }, []);

  // Stack.Protected usuwa ze stosu ekrany, których guard jest false, i przekierowuje na `index`.
  // Dzięki temu zalogowany użytkownik nie wróci (wstecz, deep link) do logowania/rejestracji,
  // a wylogowany nie zostanie na ekranach aplikacji. Przy 'unknown' (start) dostępny jest tylko `index`.
  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.onBackground,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />

        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="login/index" options={{ title: 'Logowanie' }} />
          <Stack.Screen name="login/send-otp" options={{ title: 'Zresetuj hasło' }} />
          <Stack.Screen name="login/verify-otp" options={{ title: 'Weryfikacja OTP' }} />
          <Stack.Screen name="register/index" options={{ title: 'Rejestracja' }} />
          <Stack.Screen name="register/otp" options={{ title: 'Weryfikacja OTP' }} />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="search" options={{ title: 'Szukaj' }} />
          <Stack.Screen name="settings/index" options={{ title: 'Ustawienia' }} />
          <Stack.Screen name="settings/devices" options={{ title: 'Twoje urządzenia' }} />
        </Stack.Protected>
      </Stack>
      <Toast />
    </>
  );
}
