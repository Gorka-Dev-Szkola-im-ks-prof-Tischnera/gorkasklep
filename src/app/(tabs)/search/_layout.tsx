import { Stack } from 'expo-router';
import { useStackScreenOptions } from '@/theme';

export default function SearchStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Szukaj' }} />
      <Stack.Screen name="filters" options={{ title: 'Filtry' }} />
    </Stack>
  );
}
