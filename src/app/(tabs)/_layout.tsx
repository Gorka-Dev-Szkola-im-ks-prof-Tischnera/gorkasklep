import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useUnreadCount } from '@/hooks/useChat';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

// Natywna dolna nawigacja Material 3: jeden pasek dla wszystkich zakładek (bez animacji stosu),
// sama obsługuje dolny odstęp od systemowego paska nawigacji. Każda zakładka ma własny Stack
// (nagłówek + ekrany wypychane, np. Konto → Urządzenia).
export default function TabsLayout() {
  const t = useT();
  const { colors } = useAppTheme();
  const unread = useUnreadCount();

  return (
    <NativeTabs
      backgroundColor={colors.surfaceContainer}
      indicatorColor={colors.secondaryContainer}
      iconColor={{ default: colors.onSurfaceVariant, selected: colors.onSecondaryContainer }}
      labelStyle={{
        default: { color: colors.onSurfaceVariant },
        selected: { color: colors.onSurface },
      }}
      labelVisibilityMode="labeled"
      activityEnabled
    >
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Icon md="home" />
        <NativeTabs.Trigger.Label>{t('nav.home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Icon md="search" />
        <NativeTabs.Trigger.Label>{t('nav.search')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* Przycisk, nie zakładka: `disabled` blokuje przełączenie (tabPress nie obsługuje
          preventDefault), a listener otwiera formularz w głównym Stacku. */}
      <NativeTabs.Trigger
        name="add"
        disabled
        listeners={{ tabPress: () => router.push('/listing/add') }}
      >
        <NativeTabs.Trigger.Icon md="add_circle" />
        <NativeTabs.Trigger.Label>{t('nav.add')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="chat">
        <NativeTabs.Trigger.Icon md="chat" />
        <NativeTabs.Trigger.Label>{t('nav.messages')}</NativeTabs.Trigger.Label>
        {/* `hidden` na Androidzie nie działa: zostaje plakietka „0”. */}
        {unread > 0 && <NativeTabs.Trigger.Badge>{unread > 99 ? '99+' : String(unread)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon md="person" />
        <NativeTabs.Trigger.Label>{t('nav.account')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
