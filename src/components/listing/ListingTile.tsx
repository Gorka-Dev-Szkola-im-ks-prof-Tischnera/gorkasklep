import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import type { ListingSummary } from '@/api/listings';
import { GlassSurface } from '@/components/GlassSurface';
import { useAppTheme } from '@/theme';
import { FavoriteButton } from './FavoriteButton';
import { displayName, formatPrice, formatServerDate } from './listingFormat';
import { StatusBadge } from './StatusBadge';
import { Thumbnail } from './Thumbnail';

/** Pionowy kafelek ogłoszenia do siatki: wysokie zdjęcie, pod nim cena i nazwa. */
export function ListingTile({ listing }: { listing: ListingSummary }) {
  const { colors } = useAppTheme();
  return (
    <View>
      {/* Serduszko leży obok, a nie wewnątrz, więc jego dotknięcie nie otwiera ogłoszenia. */}
      <Pressable
        onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Thumbnail path={listing.main_image} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12 }} />
        <View style={{ paddingTop: 8, paddingHorizontal: 4, gap: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.primary }}>{formatPrice(listing.price)}</Text>
          <Text numberOfLines={2} style={{ fontSize: 14, lineHeight: 19, color: colors.onBackground }}>
            {listing.name}
          </Text>
          {listing.is_mine && listing.status !== 'accepted' && <StatusBadge status={listing.status} />}
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.onSurfaceVariant }}>
            {listing.is_mine ? 'Twoje ogłoszenie' : displayName(listing.author.username)}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.onSurfaceVariant }}>
            {formatServerDate(listing.created_at)}
          </Text>
        </View>
      </Pressable>
      <GlassSurface
        interactive
        style={{
          position: 'absolute',
          top: 6,
          right: 6,
          borderRadius: 24,
          backgroundColor: colors.surfaceContainer,
          elevation: 2,
        }}
      >
        <FavoriteButton listing={listing} />
      </GlassSurface>
    </View>
  );
}
