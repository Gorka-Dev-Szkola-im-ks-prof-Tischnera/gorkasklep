import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/Text';
import { mediaUrl } from '@/api/listings';
import { useAppTheme } from '@/theme';

type Props = {
  /** Ścieżka z backendu (`/media/avatars/...`) albo `null`. */
  path: string | null;
  username: string | null;
  size: number;
};

/**
 * Zdjęcie innej osoby do zwykłych widoków RN (wewnątrz `Host` służy `Avatar`).
 * Bez zdjęcia pokazuje inicjał, a bez nicku ikonę. Dla czytnika ekranu jest ozdobą: nick stoi obok.
 */
export function UserAvatar({ path, username, size }: Props) {
  const { colors } = useAppTheme();
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const initial = username?.trim().charAt(0).toUpperCase();
  const style = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primaryContainer };

  if (path && failedPath !== path) {
    return (
      <Image
        source={{ uri: mediaUrl(path) }}
        contentFit="cover"
        transition={150}
        onError={() => setFailedPath(path)}
        style={style}
      />
    );
  }
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[style, { alignItems: 'center', justifyContent: 'center' }]}
    >
      {initial ? (
        <Text allowFontScaling={false} style={{ fontSize: size * 0.42, fontWeight: '600', color: colors.onPrimaryContainer }}>
          {initial}
        </Text>
      ) : (
        <Ionicons name="person" size={size * 0.5} color={colors.onPrimaryContainer} />
      )}
    </View>
  );
}
