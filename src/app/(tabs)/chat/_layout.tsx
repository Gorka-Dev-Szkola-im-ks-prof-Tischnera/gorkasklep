import { Stack } from 'expo-router';
import { useStackScreenOptions } from '@/theme';

export default function ChatStack() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Wiadomości' }} />
    </Stack>
  );
}
