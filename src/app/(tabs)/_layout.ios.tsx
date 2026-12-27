import { DarkTheme, DefaultTheme, router, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { useUnreadCount } from '@/hooks/useChat';
import { useAppTheme } from '@/theme';

// Systemowy pasek zakładek. Na iOS 26+ jest ze szkła (Liquid Glass), zwija się przy przewijaniu,
// a „Szukaj” stoi osobno. Tła i rozmycia nie ustawiamy: rysuje je system.
export default function TabsLayout() {
  const { scheme, colors } = useAppTheme();
  const unread = useUnreadCount();

  return (
    // Bez motywu przy przełączaniu zakładek w ciemnym trybie miga białe tło.
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <NativeTabs tintColor={colors.primary} minimizeBehavior="onScrollDown" activityEnabled>
        <NativeTabs.Trigger name="(home)">
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
          <NativeTabs.Trigger.Label>Główna</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        {/* Przycisk, nie zakładka: `disabled` blokuje przełączenie, a listener otwiera formularz. */}
        <NativeTabs.Trigger name="add" disabled listeners={{ tabPress: () => router.push('/listing/add') }}>
          <NativeTabs.Trigger.Icon sf="plus.circle.fill" />
          <NativeTabs.Trigger.Label>Dodaj</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="chat">
          <NativeTabs.Trigger.Icon sf={{ default: 'message', selected: 'message.fill' }} />
          <NativeTabs.Trigger.Label>Wiadomości</NativeTabs.Trigger.Label>
          {unread > 0 && <NativeTabs.Trigger.Badge>{unread > 99 ? '99+' : String(unread)}</NativeTabs.Trigger.Badge>}
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} />
          <NativeTabs.Trigger.Label>Konto</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="search" role="search">
          <NativeTabs.Trigger.Icon sf="magnifyingglass" />
          <NativeTabs.Trigger.Label>Szukaj</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  );
}
