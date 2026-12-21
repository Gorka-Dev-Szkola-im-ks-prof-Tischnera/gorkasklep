import { Stack } from 'expo-router';
import { useStackScreenOptions } from '@/theme';

export default function SettingsStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Ustawienia' }} />
      <Stack.Screen name="devices" options={{ title: 'Twoje urządzenia' }} />
      <Stack.Screen name="listings/index" options={{ title: 'Moje ogłoszenia' }} />
      <Stack.Screen name="listings/[id]" options={{ title: 'Edytuj ogłoszenie' }} />
    </Stack>
  );
}
