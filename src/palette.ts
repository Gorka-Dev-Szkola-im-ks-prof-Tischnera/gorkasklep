import type { MaterialColors } from '@expo/ui/jetpack-compose';

// Kolory projektu „Gorka Market v5”, wspólne dla obu platform. Interfejs jest biały, szary i czarny (atrament),
// a kolor wnosi tylko tło `Bloom` i kategorie. `MaterialColors` jest samym typem, więc kod Compose nie trafia na iOS.

type Role =
  | 'primary' | 'onPrimary' | 'primaryContainer' | 'onPrimaryContainer'
  | 'secondaryContainer' | 'onSecondaryContainer' | 'tertiaryContainer' | 'onTertiaryContainer'
  | 'background' | 'onBackground' | 'surface' | 'onSurface' | 'surfaceVariant' | 'onSurfaceVariant'
  | 'surfaceContainerLow' | 'surfaceContainer' | 'surfaceContainerHigh'
  | 'outline' | 'outlineVariant' | 'error' | 'errorContainer' | 'onErrorContainer';

export type AppColors = Pick<MaterialColors, Role> & {
  /** Karta ogłoszenia, panel, pudełko z wierszami. */
  card: string;
  /** Pole albo wyróżnione miejsce na karcie. */
  field: string;
  successContainer: string;
  onSuccessContainer: string;
};

export const lightColors: AppColors = {
  primary: '#121016',
  onPrimary: '#FFFFFF',
  primaryContainer: '#DCD8E5',
  onPrimaryContainer: '#121016',
  secondaryContainer: '#DCD8E5',
  onSecondaryContainer: '#121016',
  tertiaryContainer: '#FFEFD2',
  onTertiaryContainer: '#7A480A',
  background: '#E8E6ED',
  onBackground: '#121016',
  surface: '#E8E6ED',
  onSurface: '#121016',
  surfaceVariant: '#DCD9E3',
  onSurfaceVariant: '#5A5565',
  surfaceContainerLow: '#F2F1F5',
  surfaceContainer: '#FFFFFF',
  surfaceContainerHigh: '#F2F1F5',
  outline: '#7A7486',
  outlineVariant: '#D3CFDC',
  error: '#B3123F',
  errorContainer: '#FFE3EA',
  onErrorContainer: '#B3123F',
  card: '#FFFFFF',
  field: '#F2F1F5',
  successContainer: '#DCF5E8',
  onSuccessContainer: '#04724F',
};

// Projekt nie ma ciemnego motywu; ten odwraca atrament z bielą i zachowuje te same proporcje.
export const darkColors: AppColors = {
  primary: '#FFFFFF',
  onPrimary: '#121016',
  primaryContainer: '#3A3445',
  onPrimaryContainer: '#FFFFFF',
  secondaryContainer: '#3A3445',
  onSecondaryContainer: '#FFFFFF',
  tertiaryContainer: '#4A3310',
  onTertiaryContainer: '#FFDFAE',
  background: '#121016',
  onBackground: '#F5F3F8',
  surface: '#121016',
  onSurface: '#F5F3F8',
  surfaceVariant: '#2E2937',
  onSurfaceVariant: '#B5AFC2',
  surfaceContainerLow: '#1A1720',
  surfaceContainer: '#211D29',
  surfaceContainerHigh: '#2E2937',
  outline: '#8E8799',
  outlineVariant: '#3A3445',
  error: '#FF8FA8',
  errorContainer: '#55101F',
  onErrorContainer: '#FFDAE1',
  card: '#211D29',
  field: '#2E2937',
  successContainer: '#0E3D2A',
  onSuccessContainer: '#9FE8BF',
};

/** Cztery kroki tła `Bloom`, od najciemniejszego. Biały tekst czyta się na dwóch pierwszych. */
export type BloomColors = readonly [string, string, string, string];

export const BLOOMS = {
  magenta: ['#1b0716', '#57093f', '#c2117f', '#f7a6d8'],
  cyan: ['#04151c', '#07414f', '#0b86a3', '#8fe3f2'],
  violet: ['#0f0922', '#2c1a6b', '#6a3fe0', '#c3aeff'],
  red: ['#1e0a07', '#6b1d12', '#cf4226', '#ffbb9f'],
  gold: ['#1d1402', '#574005', '#a87a00', '#ffe07d'],
  blue: ['#061023', '#12306e', '#2b62e3', '#a6c5ff'],
  green: ['#05180f', '#0b4a2e', '#0d8a54', '#9fe8bf'],
} as const satisfies Record<string, BloomColors>;

const ORDER: BloomColors[] = Object.values(BLOOMS);

export function bloomAt(index: number): BloomColors {
  return ORDER[index % ORDER.length];
}
