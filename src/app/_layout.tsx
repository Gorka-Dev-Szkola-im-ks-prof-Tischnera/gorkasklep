import { Stack } from 'expo-router';
import { useAppTheme } from '../theme';
import Toast from 'react-native-toast-message';

export default function Startup() {
 
  const { colors } = useAppTheme();
  return (
    <><Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.onBackground,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login/index" options={{ title: 'Logowanie' }} />
      <Stack.Screen name="register/index" options={{ title: 'Rejestracja' }} />
      <Stack.Screen name="register/otp" options={{ title: 'Weryfikacja OTP' }} />
      <Stack.Screen name="login/verify-otp" options={{ title: 'Weryfikacja OTP' }} />
      <Stack.Screen name="login/send-otp" options={{ title: 'Zresetuj hasło' }} />
      <Stack.Screen name="settings/index" options={{ title: 'Ustawienia' }} />
      <Stack.Screen name="settings/devices" options={{ title: 'Twoje urządzenia' }} />
    </Stack><Toast /></>
  );
}