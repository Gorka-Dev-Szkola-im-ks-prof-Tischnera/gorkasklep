import { StyleSheet, useColorScheme } from 'react-native';

import { fonts } from './fonts';
import { darkColors, lightColors } from './palette';

// Wersja iOS pliku theme.ts: te same eksporty i kolory, ale nagłówki na iOS 26+ rysuje sam system (Liquid Glass).

export const spacing = {
  small: 8,
  medium: 12,
  large: 24,
} as const;

export const typography = {
  title: { fontSize: 34, fontFamily: fonts.bold, letterSpacing: -1 },
  screenTitle: { fontSize: 28, fontFamily: fonts.bold, letterSpacing: -0.8 },
  body: { fontSize: 17, fontFamily: fonts.medium },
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

export function useAppTheme() {
  const scheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: scheme === 'dark' ? darkColors : lightColors };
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
    headerTitleStyle: { color: colors.onBackground, fontFamily: fonts.bold },
    headerLargeTitleStyle: { color: colors.onBackground, fontFamily: fonts.bold },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    contentStyle: { backgroundColor: colors.background },
  };
}
