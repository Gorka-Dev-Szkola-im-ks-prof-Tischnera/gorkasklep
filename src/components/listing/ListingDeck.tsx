import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { ListingSummary } from '@/api/listings';
import { Text } from '@/components/Text';
import { useT } from '@/i18n';
import { lightColors } from '@/palette';
import { displayName, formatPrice } from './listingFormat';
import { Thumbnail } from './Thumbnail';

const GAP = 10;

type Props = {
  listings: ListingSummary[];
  /** Szerokość całej karuzeli. */
  width: number;
  /** Karta na środku po zatrzymaniu przewijania. */
  onIndexChange: (index: number) => void;
};

/** Karuzela nowych ogłoszeń na tle `Bloom`: środkowa karta jest biała, sąsiednie przygaszone. */
export function ListingDeck({ listings, width, onIndexChange }: Props) {
  const cardWidth = Math.min(Math.round(width * 0.76), 340);
  const step = cardWidth + GAP;
  const position = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    position.set(event.contentOffset.x / step);
  });
  return (
    <Animated.ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={step}
      disableIntervalMomentum
      onScroll={onScroll}
      scrollEventThrottle={16}
      onMomentumScrollEnd={({ nativeEvent }) => {
        const index = Math.round(nativeEvent.contentOffset.x / step);
        onIndexChange(Math.min(Math.max(index, 0), listings.length - 1));
      }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: (width - cardWidth) / 2 }}
    >
      {listings.map((listing, index) => (
        <DeckCard key={listing.id} listing={listing} index={index} position={position} width={cardWidth} />
      ))}
    </Animated.ScrollView>
  );
}

function DeckCard({ listing, index, position, width }: {
  listing: ListingSummary;
  index: number;
  position: SharedValue<number>;
  width: number;
}) {
  const t = useT();
  const [pressed, setPressed] = useState(false);
  const photo = Math.round(width * 0.84);
  const overhang = Math.round(width * 0.14);

  const cardStyle = useAnimatedStyle(() => {
    const distance = Math.min(Math.abs(position.get() - index), 1);
    return { backgroundColor: interpolateColor(distance, [0, 1], ['rgba(255, 255, 255, 1)', 'rgba(255, 255, 255, 0.2)']) };
  });
  const scaleStyle = useAnimatedStyle(() => {
    const distance = Math.min(Math.abs(position.get() - index), 1);
    return { transform: [{ scale: interpolate(distance, [0, 1], [1, 0.88]) }] };
  });
  const textStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.get() - index), [0, 0.6], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View style={[{ width, paddingTop: overhang }, scaleStyle]}>
      <Pressable
        onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        style={{ opacity: pressed ? 0.85 : 1 }}
      >
        <Animated.View style={[{ borderRadius: 36, alignItems: 'center', paddingBottom: 24 }, cardStyle]}>
          <View
            style={{
              width: photo,
              marginTop: -overhang,
              borderRadius: 28,
              backgroundColor: lightColors.surfaceVariant,
              boxShadow: '0 24px 28px -10px rgba(12, 2, 18, 0.45)',
            }}
          >
            <Thumbnail path={listing.main_image} style={{ width: photo, aspectRatio: 1.08, borderRadius: 28 }} />
          </View>
          <Animated.View style={[{ alignItems: 'center', paddingTop: 18, paddingHorizontal: 20, gap: 2 }, textStyle]}>
            <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '600', color: lightColors.onSurface }}>
              {listing.name}
            </Text>
            <Text style={{ fontSize: 28, fontWeight: '700', letterSpacing: -0.9, color: lightColors.onSurface }}>
              {formatPrice(listing.price, t)}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 14, color: lightColors.onSurfaceVariant }}>
              {listing.is_mine ? t('listing.yours') : displayName(listing.author.username, t)}
            </Text>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
