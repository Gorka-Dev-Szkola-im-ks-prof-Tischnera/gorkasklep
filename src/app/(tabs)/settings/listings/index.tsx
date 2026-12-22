import { Button, Host, Text as ComposeText, TextButton } from '@expo/ui/jetpack-compose';
import type { MaterialColors } from '@expo/ui/jetpack-compose';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { getErrorMessage } from '@/api/client';
import {
  deleteListing,
  fetchMyListings,
  isBeingVerified,
  type ListingSummary,
} from '@/api/listings';
import { formatPrice, formatServerDate } from '@/components/listing/listingFormat';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { Thumbnail } from '@/components/listing/Thumbnail';
import { useAppTheme } from '@/theme';

function ListingRow({
  listing,
  colors,
  scheme,
  busy,
  onEdit,
  onDelete,
}: {
  listing: ListingSummary;
  colors: MaterialColors;
  scheme: 'light' | 'dark';
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // Do końca weryfikacji backend odrzuca edycję; usuwanie działa zawsze.
  const locked = isBeingVerified(listing.status);

  return (
    <View
      style={{
        marginHorizontal: 16,
        marginVertical: 6,
        padding: 12,
        borderRadius: 12,
        backgroundColor: colors.surfaceContainer,
        opacity: busy ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: 'row' }}>
        <Thumbnail path={listing.main_image} />

        <View style={{ flex: 1, marginLeft: 12, gap: 4 }}>
          <Text numberOfLines={2} style={{ fontSize: 16, fontWeight: '600', color: colors.onSurface }}>
            {listing.name}
          </Text>
          <Text style={{ fontSize: 15, color: colors.primary }}>{formatPrice(listing.price)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <StatusBadge status={listing.status} />
            <Text style={{ fontSize: 12, color: colors.onSurfaceVariant }}>
              {formatServerDate(listing.created_at)}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 }}>
        {locked && (
          <Text style={{ flex: 1, fontSize: 12, color: colors.onSurfaceVariant }}>
            Edycja będzie możliwa po weryfikacji.
          </Text>
        )}
        <Host matchContents colorScheme={scheme}>
          <TextButton enabled={!busy} onClick={onDelete}>
            <ComposeText color={colors.error}>Usuń</ComposeText>
          </TextButton>
        </Host>
        <Host matchContents colorScheme={scheme}>
          <TextButton enabled={!busy && !locked} onClick={onEdit}>
            <ComposeText>Edytuj</ComposeText>
          </TextButton>
        </Host>
      </View>
    </View>
  );
}

export default function MyListingsScreen() {
  const { scheme, colors } = useAppTheme();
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
      if (current === generation.current) setError(getErrorMessage(err, 'Nie udało się pobrać ogłoszeń'));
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
      Toast.show({ type: 'error', text1: 'Nie udało się pobrać ogłoszeń', text2: getErrorMessage(err, 'Spróbuj ponownie') });
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = async (listing: ListingSummary) => {
    setDeletingId(listing.id);
    try {
      await deleteListing(listing.id);
      setItems((prev) => prev.filter((item) => item.id !== listing.id));
      Toast.show({ type: 'success', text1: 'Ogłoszenie usunięte' });
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Nie udało się usunąć ogłoszenia', text2: getErrorMessage(err, 'Spróbuj ponownie') });
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (listing: ListingSummary) => {
    Alert.alert('Usunąć ogłoszenie?', `„${listing.name}” zostanie usunięte razem ze zdjęciami. Tego nie da się cofnąć.`, [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Usuń', style: 'destructive', onPress: () => void remove(listing) },
    ]);
  };

  const emptyState = !loaded ? (
    <ActivityIndicator style={{ marginTop: 48 }} color={colors.primary} />
  ) : (
    <View style={{ alignItems: 'center', marginTop: 48, paddingHorizontal: 24, gap: 16 }}>
      <Text style={{ fontSize: 16, color: error ? colors.error : colors.onSurfaceVariant, textAlign: 'center' }}>
        {error ?? 'Nie masz jeszcze żadnych ogłoszeń.'}
      </Text>
      <Host matchContents colorScheme={scheme}>
        {error ? (
          <Button onClick={() => void loadFirstPage()}>
            <ComposeText>Spróbuj ponownie</ComposeText>
          </Button>
        ) : (
          <Button onClick={() => router.push('/listing/add')}>
            <ComposeText>Dodaj ogłoszenie</ComposeText>
          </Button>
        )}
      </Host>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingVertical: 8, flexGrow: 1 }}
        renderItem={({ item }) => (
          <ListingRow
            listing={item}
            colors={colors}
            scheme={scheme}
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
