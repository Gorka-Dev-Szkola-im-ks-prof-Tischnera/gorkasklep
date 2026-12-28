import { Stack } from 'expo-router';
import { useT } from '@/i18n';
import { rootTabOptions, useStackScreenOptions } from '@/theme';

export default function ChatStack() {
  const t = useT();
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: t('nav.messages'), ...rootTabOptions }} />
    </Stack>
  );
}
