import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Modal, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import { mediaUrl, type ListingDetails } from '@/api/listings';
import { GlassSurface } from '@/components/GlassSurface';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

type Photos = ListingDetails['images'];

type GalleryProps = {
  images: Photos;
  width: number;
  height: number;
  /** Dolny pas zdjęcia zasłonięty przez panel z opisem. */
  bottomInset?: number;
  /** Numer zdjęcia trzyma ekran, żeby przetrwał zmianę układu po złożeniu telefonu. */
  index: number;
  onIndexChange: (index: number) => void;
  onPress: () => void;
};

/** Duże zdjęcia przewijane w bok; dotknięcie ma otworzyć `FullscreenGallery`. */
export function PhotoGallery({ images, width, height, bottomInset = 0, index, onIndexChange, onPress }: GalleryProps) {
  const { colors } = useAppTheme();

  if (images.length === 0) {
    return (
      <View
        importantForAccessibility="no-hide-descendants"
        style={{
          width,
          height,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceVariant,
        }}
      >
        <Ionicons name="image-outline" size={48} color={colors.onSurfaceVariant} />
      </View>
    );
  }

  return (
    <View>
      <PhotoPager
        key={width}
        images={images}
        width={width}
        height={height}
        fit="cover"
        index={index}
        onIndexChange={onIndexChange}
        onPress={onPress}
      />
      {images.length > 1 && <Counter index={index} count={images.length} bottom={bottomInset + 16} />}
    </View>
  );
}

/** Całe zdjęcia na pełnym ekranie. Renderuj poza układem, który się przebudowuje, żeby złożenie telefonu go nie zamknęło. */
export function FullscreenGallery({ images, startIndex, visible, onClose }: {
  images: Photos;
  startIndex: number;
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent={false} animationType="fade" onRequestClose={onClose}>
      <FullscreenPhotos images={images} startIndex={startIndex} onClose={onClose} />
    </Modal>
  );
}

/** Po zmianie szerokości daj nowy `key`: przewinięcie w punktach nie pasuje już do zdjęcia. */
function PhotoPager({ images, width, height, fit, index, onIndexChange, onPress }: {
  images: Photos;
  width: number;
  height: number;
  fit: 'cover' | 'contain';
  /** Zdjęcie widoczne na początku. */
  index: number;
  onIndexChange: (index: number) => void;
  onPress?: () => void;
}) {
  const t = useT();
  const { colors } = useAppTheme();
  const [startIndex] = useState(index);
  return (
    <FlatList
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      data={images}
      keyExtractor={(image) => image.url}
      initialScrollIndex={startIndex}
      getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
      onMomentumScrollEnd={(event) => onIndexChange(Math.round(event.nativeEvent.contentOffset.x / width))}
      renderItem={({ item, index: position }) => {
        const label = t('photo.numberOf', { number: position + 1, count: images.length });
        const photo = (
          <Image
            source={{ uri: mediaUrl(item.url) }}
            contentFit={fit}
            transition={150}
            accessible={!onPress}
            accessibilityLabel={onPress ? undefined : label}
            style={{ width, height, backgroundColor: fit === 'cover' ? colors.surfaceVariant : 'black' }}
          />
        );
        if (!onPress) return photo;
        return (
          <Pressable onPress={onPress} accessibilityRole="imagebutton" accessibilityLabel={label}>
            {photo}
          </Pressable>
        );
      }}
    />
  );
}

/** „2/5” na zdjęciu. Ciemne tło w obu motywach, bo leży na zdjęciu. */
function Counter({ index, count, left = 16, bottom = 16 }: { index: number; count: number; left?: number; bottom?: number }) {
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        left,
        bottom,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
      }}
    >
      <Text style={{ fontSize: 13, color: 'white' }}>{`${index + 1}/${count}`}</Text>
    </View>
  );
}

function FullscreenPhotos({ images, startIndex, onClose }: { images: Photos; startIndex: number; onClose: () => void }) {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);
  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <PhotoPager key={width} images={images} width={width} height={height} fit="contain" index={index} onIndexChange={setIndex} />
      {images.length > 1 && <Counter index={index} count={images.length} left={insets.left + 16} bottom={insets.bottom + 16} />}
      <GlassSurface
        interactive
        style={{
          position: 'absolute',
          top: insets.top + 8,
          left: insets.left + 8,
          borderRadius: 24,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
        }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('photo.closeAll')}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="close" size={24} color="white" />
        </Pressable>
      </GlassSurface>
    </View>
  );
}
