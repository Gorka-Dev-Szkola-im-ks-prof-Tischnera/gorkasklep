import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import type { ListingSummary } from '@/api/listings';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import { FavoriteButton } from './FavoriteButton';
import { displayName, formatPrice, formatServerDate } from './listingFormat';
import { StatusBadge } from './StatusBadge';
import { Thumbnail } from './Thumbnail';

/** Ogłoszenie na liście wyników i w „Polubionych”. Dotknięcie otwiera szczegóły. */
export function ListingCard({ listing }: { listing: ListingSummary }) {
  const t = useT();
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        marginHorizontal: 16,
        marginVertical: 6,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: colors.surfaceContainer,
      }}
    >
      {/* Serduszko leży obok, a nie wewnątrz, więc jego dotknięcie nie otwiera ogłoszenia. */}
      <Pressable
        onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
        accessibilityRole="button"
        android_ripple={{ color: colors.outlineVariant }}
        style={{ flex: 1, flexDirection: 'row', padding: 12, paddingRight: 4 }}
      >
        <Thumbnail path={listing.main_image} />
        <View style={{ flex: 1, marginLeft: 12, gap: 4 }}>
          <Text numberOfLines={2} style={{ fontSize: 16, fontWeight: '600', color: colors.onSurface }}>
            {listing.name}
          </Text>
          <Text style={{ fontSize: 15, color: colors.primary }}>{formatPrice(listing.price, t)}</Text>
          {listing.is_mine && listing.status !== 'accepted' && <StatusBadge status={listing.status} />}
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.onSurfaceVariant }}>
            {listing.is_mine ? t('listing.yours') : displayName(listing.author.username, t)}
            {' · '}
            {formatServerDate(listing.created_at, t)}
          </Text>
        </View>
      </Pressable>
      <View style={{ padding: 4 }}>
        <FavoriteButton listing={listing} />
      </View>
    </View>
  );
}
