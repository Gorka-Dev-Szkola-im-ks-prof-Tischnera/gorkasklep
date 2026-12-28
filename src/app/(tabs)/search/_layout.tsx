import { Stack } from 'expo-router';
import { useT } from '@/i18n';
import { useStackScreenOptions } from '@/theme';

export default function SearchStack() {
  const t = useT();
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: t('nav.search') }} />
      <Stack.Screen name="filters" options={{ title: t('nav.filters') }} />
    </Stack>
  );
}
