import { Stack } from 'expo-router';
import { rootTabOptions, useStackScreenOptions } from '@/theme';

export default function ChatStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Wiadomości', ...rootTabOptions }} />
    </Stack>
  );
}
