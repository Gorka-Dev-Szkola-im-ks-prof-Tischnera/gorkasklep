import { useEffect } from 'react';
import { View } from 'react-native';

import { CenteredMessage } from '@/components/CenteredMessage';
import { ListingList } from '@/components/listing/ListingList';
import { useFavorites } from '@/hooks/useFavorites';
import { usePagedListings } from '@/hooks/usePagedListings';
import { useT } from '@/i18n';
import { layout, useAppTheme } from '@/theme';

export default function Favorites() {
  const t = useT();
  const { colors } = useAppTheme();
  const listings = usePagedListings({ favorites: true });
  const favorites = useFavorites();
  // Usunięte polubienie znika od razu, a po błędzie zapisu ogłoszenie wraca na swoje miejsce.
  const visible = listings.items.filter((item) => favorites.get(item.id) ?? item.is_favorite);

  // Po usunięciu wszystkich wczytanych pozycji pusta lista nie wywoła onEndReached.
  const { hasMore, moreError, loadMore } = listings;
  const needsMore = visible.length === 0 && hasMore && !moreError;
  useEffect(() => {
    if (needsMore) void loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `loadMore` zmienia się przy każdym renderze
  }, [needsMore]);

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      <ListingList
        listings={listings}
        items={visible}
        empty={<CenteredMessage art={require('../../../../assets/art/dzwonek.webp')} message={t('favorites.none')} />}
      />
    </View>
  );
}
