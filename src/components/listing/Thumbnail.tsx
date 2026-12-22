import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type DimensionValue } from 'react-native';

import { mediaUrl } from '@/api/listings';
import { useAppTheme } from '@/theme';

type Props = {
  path: string | null;
  /** Rozmiar i zaokrąglenie; domyślnie kwadrat 72 dp. */
  style?: { width: DimensionValue; aspectRatio: number; borderRadius: number };
};

const SQUARE = { width: 72, aspectRatio: 1, borderRadius: 8 };

/** Zdjęcie główne; przy braku zdjęcia albo błędzie wczytania (np. 404) ikona zastępcza. */
export function Thumbnail({ path, style: shape = SQUARE }: Props) {
  const { colors } = useAppTheme();
  // Zapamiętujemy ścieżkę, a nie flagę: po podmianie zdjęcia próbujemy wczytać nowe.
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const style = { ...shape, backgroundColor: colors.surfaceVariant };

  if (!path || failedPath === path) {
    return (
      <View
        importantForAccessibility="no-hide-descendants"
        style={[style, { alignItems: 'center', justifyContent: 'center' }]}
      >
        <Ionicons name="image-outline" size={28} color={colors.onSurfaceVariant} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: mediaUrl(path) }}
      contentFit="cover"
      transition={150}
      onError={(event) => {
        console.warn('Nie udało się wczytać zdjęcia', mediaUrl(path), event.error);
        setFailedPath(path);
      }}
      style={style}
    />
  );
}
