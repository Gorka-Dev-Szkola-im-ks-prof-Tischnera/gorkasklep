import { useMaterialColors } from '@expo/ui/jetpack-compose';
import { StyleSheet, useColorScheme } from 'react-native';

// Shared measurements, in density-independent pixels (dp).
export const spacing = {
  small: 8,
  medium: 12,
  large: 24,
} as const;

// Expo UI Compose Text has its own style type; these are not RN Text styles.
export const typography = {
  title: { fontSize: 32, fontWeight: 'bold' },
  screenTitle: { fontSize: 28, fontWeight: 'bold' },
  body: { fontSize: 16 },
} as const;

// These styles are for React Native containers around the Compose Host.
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

// Material You follows the system wallpaper on supported Android devices.
// Host receives the same scheme so its components match these colors.
export function useAppTheme() {
  const scheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = useMaterialColors({ colorScheme: scheme });
  return { scheme, colors };
}

/** Dodatkowe opcje pierwszego ekranu zakładki; na iOS włączają duży tytuł (theme.ios.ts). */
export const rootTabOptions: { headerLargeTitleEnabled?: boolean } = {};

// Wspólny wygląd nagłówków dla wszystkich Stacków (root i zagnieżdżone w zakładkach).
export function useStackScreenOptions() {
  const { colors } = useAppTheme();
  return {
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.onBackground,
    headerShadowVisible: false,
    contentStyle: { backgroundColor: colors.background },
  };
}
