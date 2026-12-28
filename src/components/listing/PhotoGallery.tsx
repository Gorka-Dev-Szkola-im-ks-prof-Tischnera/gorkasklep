import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mediaUrl, type ListingDetails } from '@/api/listings';
import { GlassSurface } from '@/components/GlassSurface';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

type Photos = ListingDetails['images'];

/** Duże zdjęcia przewijane w bok; dotknięcie otwiera całe zdjęcie na pełnym ekranie. */
export function PhotoGallery({ images }: { images: Photos }) {
  const { colors } = useAppTheme();
  const { width, height: screenHeight } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  // Pionowy kadr, ale tak, żeby tytuł i cena były widoczne bez przewijania.
  const height = Math.round(Math.min(width * 1.25, screenHeight * 0.55));

  if (images.length === 0) {
    return (
      <View
        importantForAccessibility="no-hide-descendants"
        style={{
          height: Math.round(height * 0.6),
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
      <PhotoPager images={images} width={width} height={height} fit="cover" index={0} onIndexChange={setIndex} onPress={() => setFullscreen(true)} />
      {images.length > 1 && <Counter index={index} count={images.length} />}
      <Modal visible={fullscreen} transparent={false} animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <FullscreenPhotos images={images} startIndex={index} onClose={() => setFullscreen(false)} />
      </Modal>
    </View>
  );
}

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
  return (
    <FlatList
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      data={images}
      keyExtractor={(image) => image.url}
      initialScrollIndex={index}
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
function Counter({ index, count, bottom = 16 }: { index: number; count: number; bottom?: number }) {
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        left: 16,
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
      <PhotoPager images={images} width={width} height={height} fit="contain" index={startIndex} onIndexChange={setIndex} />
      {images.length > 1 && <Counter index={index} count={images.length} bottom={insets.bottom + 16} />}
      <GlassSurface
        interactive
        style={{
          position: 'absolute',
          top: insets.top + 8,
          left: 8,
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
