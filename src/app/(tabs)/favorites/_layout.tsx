import { Stack } from 'expo-router';
import { useStackScreenOptions } from '@/theme';

export default function FavoritesStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Polubione' }} />
    </Stack>
  );
}
