import { Image as SymbolImage, RNHostView } from '@expo/ui/swift-ui';
import { accessibilityLabel } from '@expo/ui/swift-ui/modifiers';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';

import { useAppTheme } from '@/theme';
import type { Avatar as AndroidAvatar } from './Avatar';

/** Okrągłe zdjęcie profilowe. Renderuj wewnątrz `Host`. */
export function Avatar({ uri, size }: ComponentProps<typeof AndroidAvatar>) {
  const { colors } = useAppTheme();
  if (!uri) {
    return (
      <SymbolImage
        systemName="person.crop.circle.fill"
        size={size}
        color={colors.outline}
        modifiers={[accessibilityLabel('Domyślny awatar')]}
      />
    );
  }
  // `Image` ze SwiftUI wczytuje tylko pliki lokalne, dlatego zdjęcie rysuje expo-image.
  return (
    <RNHostView matchContents>
      <Image
        key={uri}
        source={{ uri }}
        contentFit="cover"
        accessibilityLabel="Zdjęcie profilowe"
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    </RNHostView>
  );
}
