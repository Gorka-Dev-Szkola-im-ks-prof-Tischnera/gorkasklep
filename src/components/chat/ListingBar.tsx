import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import type { ChatListing } from '@/api/chat';
import { formatPrice } from '@/components/listing/listingFormat';
import { Thumbnail } from '@/components/listing/Thumbnail';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';

/** Ogłoszenie, którego dotyczy rozmowa. Niedostępne (usunięte, w weryfikacji) nie jest klikalne. */
export function ListingBar({ listing }: { listing: ChatListing }) {
  const t = useT();
  const { colors } = useAppTheme();
  const { readable } = useScreenLayout();
  const id = listing.is_available ? listing.id : null;
  return (
    <Pressable
      disabled={id === null}
      onPress={() => id && router.push({ pathname: '/listing/[id]', params: { id } })}
      accessibilityRole={id ? 'button' : undefined}
      android_ripple={{ color: colors.outlineVariant }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.medium,
        paddingLeft: readable.paddingLeft + 16,
        paddingRight: readable.paddingRight + 16,
        paddingVertical: spacing.small,
        backgroundColor: colors.card,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.outlineVariant,
      }}
    >
      <Thumbnail path={listing.main_image} style={{ width: 52, aspectRatio: 1, borderRadius: 16 }} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '600', color: colors.onSurface }}>
          {listing.name}
        </Text>
        <Text style={{ fontSize: 16, fontWeight: '700', letterSpacing: -0.4, color: id ? colors.onSurface : colors.onSurfaceVariant }}>
          {id && listing.price !== null ? formatPrice(listing.price, t) : t('listing.unavailableShort')}
        </Text>
      </View>
    </Pressable>
  );
}
