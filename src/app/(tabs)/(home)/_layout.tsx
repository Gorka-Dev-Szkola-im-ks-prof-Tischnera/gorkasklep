import { Stack } from 'expo-router';
import { useStackScreenOptions } from '@/theme';

export default function HomeStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Strona główna' }} />
    </Stack>
  );
}
