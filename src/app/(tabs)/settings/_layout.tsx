import { Stack } from 'expo-router';
import { rootTabOptions, useStackScreenOptions } from '@/theme';

export default function SettingsStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Konto', ...rootTabOptions }} />
      <Stack.Screen name="profile" options={{ title: 'Profil' }} />
      <Stack.Screen name="change-password" options={{ title: 'Zmień hasło' }} />
      <Stack.Screen name="reset-password/index" options={{ title: 'Zresetuj hasło' }} />
      <Stack.Screen name="reset-password/verify" options={{ title: 'Weryfikacja OTP' }} />
      <Stack.Screen name="linked-accounts" options={{ title: 'Połączone konta' }} />
      <Stack.Screen name="devices" options={{ title: 'Twoje urządzenia' }} />
      <Stack.Screen name="favorites" options={{ title: 'Polubione' }} />
      <Stack.Screen name="blocked" options={{ title: 'Zablokowani' }} />
      <Stack.Screen name="listings/index" options={{ title: 'Moje ogłoszenia' }} />
      <Stack.Screen name="listings/[id]" options={{ title: 'Edytuj ogłoszenie' }} />
    </Stack>
  );
}
