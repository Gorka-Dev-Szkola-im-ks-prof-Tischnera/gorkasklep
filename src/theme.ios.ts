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

// Akcent to zieleń marki; tła, etykiety i separatory odpowiadają kolorom systemowym iOS.
const light: AppColors = {
  primary: '#4C6A00',
  onPrimary: '#FFFFFF',
  primaryContainer: '#DDF5A3',
  onPrimaryContainer: '#1B2600',
  secondaryContainer: '#E8EDD8',
  onSecondaryContainer: '#252B17',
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
  primary: '#C6FF3D',
  onPrimary: '#1B2600',
  primaryContainer: '#3A5000',
  onPrimaryContainer: '#E4FFAE',
  secondaryContainer: '#3B422B',
  onSecondaryContainer: '#DFE6C9',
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
