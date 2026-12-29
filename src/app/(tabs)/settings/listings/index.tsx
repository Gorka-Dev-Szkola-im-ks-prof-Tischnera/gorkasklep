import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { Text } from '@/components/Text';
import { getErrorMessage } from '@/api/client';
import {
  deleteListing,
  fetchMyListings,
  isBeingVerified,
  type ListingSummary,
} from '@/api/listings';
import { ActionButton } from '@/components/ActionButton';
import { formatPrice, formatServerDate } from '@/components/listing/listingFormat';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { Thumbnail } from '@/components/listing/Thumbnail';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { translate, useT } from '@/i18n';
import type { AppColors } from '@/palette';
import { useAppTheme } from '@/theme';

function ListingRow({
  listing,
  colors,
  busy,
  onEdit,
  onDelete,
}: {
  listing: ListingSummary;
  colors: AppColors;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  // Do końca weryfikacji backend odrzuca edycję; usuwanie działa zawsze.
  const locked = isBeingVerified(listing.status);

  return (
    <View
      style={{
        marginHorizontal: 16,
        marginVertical: 6,
        padding: 12,
        borderRadius: 28,
        backgroundColor: colors.card,
        opacity: busy ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: 'row' }}>
        <Thumbnail path={listing.main_image} />

        <View style={{ flex: 1, marginLeft: 12, gap: 4 }}>
          <Text numberOfLines={2} style={{ fontSize: 16, fontWeight: '600', color: colors.onSurface }}>
            {listing.name}
          </Text>
          <Text style={{ fontSize: 20, fontWeight: '700', letterSpacing: -0.6, color: colors.onSurface }}>{formatPrice(listing.price, t)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <StatusBadge status={listing.status} />
            <Text style={{ fontSize: 12, color: colors.onSurfaceVariant }}>
              {formatServerDate(listing.created_at, t)}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 }}>
        {locked && (
          <Text style={{ flex: 1, fontSize: 12, color: colors.onSurfaceVariant }}>
            {t('listing.editAfterReview')}
          </Text>
        )}
        <ActionButton variant="text" destructive enabled={!busy} label={t('common.delete')} onPress={onDelete} />
        <ActionButton variant="text" enabled={!busy && !locked} label={t('common.edit')} onPress={onEdit} />
      </View>
    </View>
  );
}

export default function MyListingsScreen() {
  const t = useT();
  const { colors } = useAppTheme();
  const { readable } = useScreenLayout();
  const [items, setItems] = useState<ListingSummary[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Odpowiedź starszego zapytania (np. doładowania sprzed odświeżenia) nie może nadpisać nowszej.
  const generation = useRef(0);

  const loadFirstPage = useCallback(async () => {
    const current = ++generation.current;
    setRefreshing(true);
    try {
      const page = await fetchMyListings(0);
      if (current !== generation.current) return;
      setItems(page.items);
      setNextOffset(page.next_offset);
      setError(null);
    } catch (err) {
      if (current === generation.current) setError(getErrorMessage(err, translate('listing.listFailed')));
    } finally {
      if (current === generation.current) {
        setRefreshing(false);
        setLoaded(true);
      }
    }
  }, []);

  // Po powrocie z edycji (albo z dodawania) lista jest pobierana od nowa.
  useFocusEffect(
    useCallback(() => {
      void loadFirstPage();
    }, [loadFirstPage]),
  );

  const loadMore = async () => {
    if (nextOffset === null || loadingMore || refreshing) return;
    const current = generation.current;
    setLoadingMore(true);
    try {
      const page = await fetchMyListings(nextOffset);
      if (current !== generation.current) return;
      // Po usunięciu ogłoszenia offsety się przesuwają; pomijamy powtórzone pozycje.
      setItems((prev) => [...prev, ...page.items.filter((item) => !prev.some((p) => p.id === item.id))]);
      setNextOffset(page.next_offset);
    } catch (err) {
      Toast.show({ type: 'error', text1: t('listing.listFailed'), text2: getErrorMessage(err, t('common.retry')) });
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = async (listing: ListingSummary) => {
    setDeletingId(listing.id);
    try {
      await deleteListing(listing.id);
      setItems((prev) => prev.filter((item) => item.id !== listing.id));
      Toast.show({ type: 'success', text1: t('listing.deleted') });
    } catch (err) {
      Toast.show({ type: 'error', text1: t('listing.deleteFailed'), text2: getErrorMessage(err, t('common.retry')) });
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (listing: ListingSummary) => {
    Alert.alert(t('listing.deleteAsk'), t('listing.deleteNamedInfo', { name: listing.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void remove(listing) },
    ]);
  };

  const emptyState = !loaded ? (
    <ActivityIndicator style={{ marginTop: 48 }} color={colors.primary} />
  ) : (
    <View style={{ alignItems: 'center', marginTop: 48, paddingHorizontal: 24, gap: 16 }}>
      <Text style={{ fontSize: 16, color: error ? colors.error : colors.onSurfaceVariant, textAlign: 'center' }}>
        {error ?? t('listing.noneMine')}
      </Text>
      {error ? (
        <ActionButton label={t('common.retry')} onPress={() => void loadFirstPage()} />
      ) : (
        <ActionButton label={t('listing.add')} onPress={() => router.push('/listing/add')} />
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { paddingVertical: 8, flexGrow: 1 }]}
        renderItem={({ item }) => (
          <ListingRow
            listing={item}
            colors={colors}
            busy={deletingId === item.id}
            onEdit={() => router.push({ pathname: '/settings/listings/[id]', params: { id: item.id } })}
            onDelete={() => confirmDelete(item)}
          />
        )}
        ListEmptyComponent={emptyState}
        ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 16 }} color={colors.primary} /> : undefined}
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing && loaded}
            onRefresh={() => void loadFirstPage()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surfaceContainer}
          />
        }
      />
    </View>
  );
}
