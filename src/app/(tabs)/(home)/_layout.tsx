import { Stack } from 'expo-router';
import { useT } from '@/i18n';
import { useStackScreenOptions } from '@/theme';

export default function HomeStack() {
  const t = useT();
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: t('nav.home'), headerShown: false }} />
    </Stack>
  );
}
