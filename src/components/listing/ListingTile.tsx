import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { ListingSummary } from '@/api/listings';
import { Text } from '@/components/Text';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import { FavoriteButton } from './FavoriteButton';
import { displayName, formatPrice } from './listingFormat';
import { StatusBadge } from './StatusBadge';
import { Thumbnail } from './Thumbnail';

/** O tyle zdjęcie wystaje nad kartę, a serduszko pod nią. */
const OVERHANG = 24;

/** Kafelek siatki: zdjęcie wychodzi ponad kartę, a serduszko siedzi na jej dolnej krawędzi. */
export function ListingTile({ listing }: { listing: ListingSummary }) {
  const t = useT();
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, paddingVertical: OVERHANG }}>
      {/* Serduszko leży obok, a nie wewnątrz, więc jego dotknięcie nie otwiera ogłoszenia. */}
      <Pressable
        onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flex: 1,
          alignItems: 'center',
          paddingHorizontal: 10,
          paddingBottom: OVERHANG + 12,
          borderRadius: 28,
          backgroundColor: colors.card,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <View
          style={{
            width: '92%',
            marginTop: -OVERHANG,
            borderRadius: 22,
            backgroundColor: colors.surfaceVariant,
            boxShadow: '0 12px 18px -8px rgba(24, 8, 30, 0.3)',
          }}
        >
          <Thumbnail path={listing.main_image} style={{ width: '100%', aspectRatio: 1, borderRadius: 22 }} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', paddingTop: 12, gap: 3 }}>
          <Text
            numberOfLines={2}
            style={{ fontSize: 15.5, lineHeight: 19, fontWeight: '600', textAlign: 'center', color: colors.onSurface }}
          >
            {listing.name}
          </Text>
          <Text style={{ fontSize: 20, fontWeight: '700', letterSpacing: -0.6, color: colors.onSurface }}>
            {formatPrice(listing.price, t)}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 13, color: colors.onSurfaceVariant }}>
            {listing.is_mine ? t('listing.yours') : displayName(listing.author.username, t)}
          </Text>
          {listing.is_mine && listing.status !== 'accepted' && (
            <View style={{ alignItems: 'center' }}>
              <StatusBadge status={listing.status} />
            </View>
          )}
        </View>
      </Pressable>
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          alignSelf: 'center',
          borderRadius: 28,
          borderWidth: 4,
          borderColor: colors.background,
        }}
      >
        <FavoriteButton listing={listing} tone="card" />
      </View>
    </View>
  );
}
