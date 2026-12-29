import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { ListingSummary } from '@/api/listings';
import { Text } from '@/components/Text';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import { FavoriteButton } from './FavoriteButton';
import { displayName, formatPrice, formatServerDate } from './listingFormat';
import { StatusBadge } from './StatusBadge';
import { Thumbnail } from './Thumbnail';

/** Ogłoszenie w „Polubionych” i na profilu. Dotknięcie otwiera szczegóły. */
export function ListingCard({ listing }: { listing: ListingSummary }) {
  const t = useT();
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 16,
        marginVertical: 4,
        paddingRight: 14,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: colors.card,
      }}
    >
      {/* Serduszko leży obok, a nie wewnątrz, więc jego dotknięcie nie otwiera ogłoszenia. */}
      <Pressable
        onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
        accessibilityRole="button"
        android_ripple={{ color: colors.outlineVariant }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 }}
      >
        <Thumbnail path={listing.main_image} style={{ width: 84, aspectRatio: 1, borderRadius: 20 }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text numberOfLines={2} style={{ fontSize: 16, lineHeight: 20, fontWeight: '600', color: colors.onSurface }}>
            {listing.name}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 13, color: colors.onSurfaceVariant }}>
            {listing.is_mine ? t('listing.yours') : displayName(listing.author.username, t)}
            {', '}
            {formatServerDate(listing.created_at, t)}
          </Text>
          <Text style={{ fontSize: 20, fontWeight: '700', letterSpacing: -0.6, color: colors.onSurface }}>
            {formatPrice(listing.price, t)}
          </Text>
          {listing.is_mine && listing.status !== 'accepted' && <StatusBadge status={listing.status} />}
        </View>
      </Pressable>
      <FavoriteButton listing={listing} />
    </View>
  );
}
