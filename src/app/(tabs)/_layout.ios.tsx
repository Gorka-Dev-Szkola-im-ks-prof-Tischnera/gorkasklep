import { DarkTheme, DefaultTheme, router, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { useUnreadCount } from '@/hooks/useChat';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

// Systemowy pasek zakładek. Na iOS 26+ jest ze szkła (Liquid Glass), zwija się przy przewijaniu.
// „Szukaj” celowo bez `role="search"`: z tą rolą system rysuje je osobno, poza paskiem.
// Tła i rozmycia nie ustawiamy: rysuje je system. Główna i Konto nie mają automatycznych odstępów listy,
// więc bez `disableTransparentOnScrollEdge` pasek na iOS < 26 byłby przezroczysty nad treścią.
export default function TabsLayout() {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const unread = useUnreadCount();

  return (
    // Bez motywu przy przełączaniu zakładek w ciemnym trybie miga białe tło.
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <NativeTabs tintColor={colors.primary} minimizeBehavior="onScrollDown" activityEnabled>
        <NativeTabs.Trigger name="(home)" disableTransparentOnScrollEdge>
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
          <NativeTabs.Trigger.Label>{t('nav.homeShort')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="search">
          <NativeTabs.Trigger.Icon sf="magnifyingglass" />
          <NativeTabs.Trigger.Label>{t('nav.search')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        {/* Przycisk, nie zakładka: `disabled` blokuje przełączenie, a listener otwiera formularz. */}
        <NativeTabs.Trigger name="add" disabled listeners={{ tabPress: () => router.push('/listing/add') }}>
          <NativeTabs.Trigger.Icon sf="plus.circle.fill" />
          <NativeTabs.Trigger.Label>{t('nav.add')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="chat">
          <NativeTabs.Trigger.Icon sf={{ default: 'message', selected: 'message.fill' }} />
          <NativeTabs.Trigger.Label>{t('nav.messages')}</NativeTabs.Trigger.Label>
          {unread > 0 && <NativeTabs.Trigger.Badge>{unread > 99 ? '99+' : String(unread)}</NativeTabs.Trigger.Badge>}
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="settings" disableTransparentOnScrollEdge>
          <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} />
          <NativeTabs.Trigger.Label>{t('nav.account')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  );
}
