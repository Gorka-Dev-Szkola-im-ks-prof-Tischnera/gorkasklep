import type { MaterialColors } from '@expo/ui/jetpack-compose';
import { StyleSheet, useColorScheme } from 'react-native';

// Wersja iOS pliku theme.ts: te same eksporty, ale kolory systemowe Apple zamiast Material You
// i nagłówki, które na iOS 26+ rysuje sam system (Liquid Glass). Typ `MaterialColors` jest tylko typem,
// kod Compose nie trafia do paczki iOS.

export const spacing = {
  small: 8,
  medium: 12,
  large: 24,
} as const;

export const typography = {
  title: { fontSize: 34, fontWeight: 'bold' },
  screenTitle: { fontSize: 28, fontWeight: 'bold' },
  body: { fontSize: 17 },
} as const;

export const layout = StyleSheet.create({
  screen: { flex: 1 },
  screenContent: { flexGrow: 1, paddingHorizontal: spacing.large, paddingBottom: spacing.large },
  horizontalPadding: { paddingHorizontal: spacing.large },
  centeredContent: { flex: 1, justifyContent: 'center' },
  bottomActions: { marginBottom: spacing.large },
  fullWidth: { width: '100%' },
  /** Przyciski na całą szerokość telefonu, ale nie szerokiego ekranu. */
  buttonColumn: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  sectionSpacer: { height: spacing.large },
});

/** Role kolorów używane w aplikacji; `Pick` pilnuje, że ich nazwy zgadzają się z Androidem. */
type AppColors = Pick<
  MaterialColors,
  | 'primary' | 'onPrimary' | 'primaryContainer' | 'onPrimaryContainer'
  | 'secondaryContainer' | 'onSecondaryContainer' | 'tertiaryContainer' | 'onTertiaryContainer'
  | 'background' | 'onBackground' | 'onSurface' | 'surfaceVariant' | 'onSurfaceVariant'
  | 'surfaceContainerLow' | 'surfaceContainer' | 'surfaceContainerHigh'
  | 'outline' | 'outlineVariant' | 'error' | 'errorContainer' | 'onErrorContainer'
>;

// Akcent to systemowy niebieski iOS (systemBlue), tła, etykiety i separatory też odpowiadają kolorom systemowym.
// Zieleń marki zostaje tylko na ikonie i splashu.
const light: AppColors = {
  primary: '#007AFF',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D9EAFF',
  onPrimaryContainer: '#002F5F',
  secondaryContainer: '#E5E5EA',
  onSecondaryContainer: '#1C1C1E',
  tertiaryContainer: '#FFE8C2',
  onTertiaryContainer: '#5A3B00',
  background: '#FFFFFF',
  onBackground: '#000000',
  onSurface: '#000000',
  surfaceVariant: '#E5E5EA',
  onSurfaceVariant: '#6C6C70',
  surfaceContainerLow: '#F9F9FB',
  surfaceContainer: '#F2F2F7',
  surfaceContainerHigh: '#E9E9EE',
  outline: '#8E8E93',
  outlineVariant: '#C6C6C8',
  error: '#D70015',
  errorContainer: '#FFDAD8',
  onErrorContainer: '#6E000B',
};

const dark: AppColors = {
  primary: '#0A84FF',
  onPrimary: '#FFFFFF',
  primaryContainer: '#0B3A6B',
  onPrimaryContainer: '#DCEBFF',
  secondaryContainer: '#2C2C2E',
  onSecondaryContainer: '#F2F2F7',
  tertiaryContainer: '#543A0B',
  onTertiaryContainer: '#FFDFAE',
  background: '#000000',
  onBackground: '#FFFFFF',
  onSurface: '#FFFFFF',
  surfaceVariant: '#2C2C2E',
  onSurfaceVariant: '#A1A1A8',
  surfaceContainerLow: '#111113',
  surfaceContainer: '#1C1C1E',
  surfaceContainerHigh: '#2C2C2E',
  outline: '#8E8E93',
  outlineVariant: '#38383A',
  error: '#FF6961',
  errorContainer: '#5C0A0F',
  onErrorContainer: '#FFDAD8',
};

export function useAppTheme() {
  const scheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: scheme === 'dark' ? dark : light };
}

/** Duży tytuł na pierwszym ekranie zakładki. */
export const rootTabOptions = { headerLargeTitleEnabled: true };

// Bez koloru tła i rozmycia: treść przewija się pod nagłówkiem, a szkło przycisków dodaje system.
// Listy na takich ekranach potrzebują `contentInsetAdjustmentBehavior="automatic"`; `Form` robi to samo.
export function useStackScreenOptions() {
  const { colors } = useAppTheme();
  return {
    headerTransparent: true,
    headerTintColor: colors.primary,
    headerTitleStyle: { color: colors.onBackground },
    headerLargeTitleStyle: { color: colors.onBackground },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    contentStyle: { backgroundColor: colors.background },
  };
}
