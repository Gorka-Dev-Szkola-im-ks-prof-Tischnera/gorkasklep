import { Stack } from 'expo-router';
import { useT } from '@/i18n';
import { rootTabOptions, useStackScreenOptions } from '@/theme';

export default function SettingsStack() {
  const t = useT();
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: t('nav.account'), ...rootTabOptions }} />
      <Stack.Screen name="profile" options={{ title: t('nav.profile') }} />
      <Stack.Screen name="change-password" options={{ title: t('password.change') }} />
      <Stack.Screen name="reset-password/index" options={{ title: t('password.reset') }} />
      <Stack.Screen name="reset-password/verify" options={{ title: t('nav.otp') }} />
      <Stack.Screen name="linked-accounts" options={{ title: t('linked.title') }} />
      <Stack.Screen name="devices" options={{ title: t('devices.title') }} />
      <Stack.Screen name="language" options={{ title: t('settings.language') }} />
      <Stack.Screen name="favorites" options={{ title: t('favorites.title') }} />
      <Stack.Screen name="blocked" options={{ title: t('settings.blocked') }} />
      <Stack.Screen name="listings/index" options={{ title: t('listing.mine') }} />
      <Stack.Screen name="listings/[id]" options={{ title: t('listing.editTitle') }} />
    </Stack>
  );
}
