import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';

import type { ListingSummary } from '@/api/listings';
import { ActionButton } from '@/components/ActionButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import type { PagedListings } from '@/hooks/usePagedListings';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import { ListingCard } from './ListingCard';
import { ListingTile } from './ListingTile';

type Props = {
  listings: PagedListings;
  /** Pozycje do pokazania, jeśli ekran dodatkowo je odsiewa. */
  items?: ListingSummary[];
  /** Siatka pionowych kafelków (dwie kolumny, na szerokim ekranie więcej) zamiast poziomych kart. */
  grid?: boolean;
  /** Pusty wynik (bez błędu). */
  empty: ReactElement;
  /** Treść nad kartami, przewijana razem z nimi. */
  header?: ReactElement;
  /** Dodatkowy przycisk przy błędzie, obok „Spróbuj ponownie”. */
  errorAction?: { label: string; onPress: () => void };
};

/** Lista kart z doładowywaniem, odświeżaniem przez pociągnięcie i stanami ładowania, błędu i pustym. */
export function ListingList({ listings, items = listings.items, grid = false, empty, header, errorAction }: Props) {
  const t = useT();
  const { colors } = useAppTheme();
  const { left, right, isWide, gridColumns } = useScreenLayout();
  const cardColumns = isWide ? 2 : 1;
  const columns = grid ? gridColumns : cardColumns;
  // Wiersze składamy sami: zmiana `numColumns` wymaga nowej listy, więc złożenie telefonu przewijałoby ją na górę.
  const rows: ListingSummary[][] = [];
  for (let start = 0; start < items.length; start += columns) rows.push(items.slice(start, start + columns));
  const { loading, error, hasMore, loadingMore, moreError, refreshing } = listings;
  const spinner = (
    <View style={{ padding: 24 }}>
      <ActivityIndicator color={colors.primary} accessibilityLabel={t('listing.loading')} />
    </View>
  );

  let emptyState = empty;
  if (error) {
    emptyState = (
      <CenteredMessage
        isError
        message={error}
        action={{ label: t('common.retry'), onPress: listings.retry }}
        secondaryAction={errorAction}
      />
    );
  } else if (moreError) {
    // Komunikat i przycisk są w stopce.
    emptyState = <></>;
  } else if (loading || hasMore) {
    emptyState = spinner;
  }

  let footer: ReactElement | undefined;
  if (moreError) {
    footer = (
      <View style={{ alignItems: 'center', padding: 16, gap: 4 }}>
        <Text style={{ color: colors.error, textAlign: 'center' }}>{moreError}</Text>
        <ActionButton variant="text" label={t('common.retry')} onPress={() => void listings.loadMore()} />
      </View>
    );
  } else if (loadingMore && items.length > 0) {
    footer = spinner;
  }

  return (
    <FlatList
      // Nowe kryteria = nowa lista od góry. Bez tego lista zmieniona pod innym ekranem (panel filtrów)
      // zostaje przewinięta poza krótszą treść i wygląda na pustą.
      key={listings.key}
      data={rows}
      keyExtractor={(row) => row[0].id}
      renderItem={({ item: row }) => (
        <View style={{ flexDirection: 'row' }}>
          {row.map((item) => (
            // Stała szerokość: niepełny ostatni wiersz nie rozciąga się na cały ekran.
            <View
              key={item.id}
              style={[{ width: `${100 / columns}%` }, grid && { paddingHorizontal: 6, paddingBottom: 16 }]}
            >
              {grid ? <ListingTile listing={item} /> : <ListingCard listing={item} />}
            </View>
          ))}
        </View>
      )}
      contentContainerStyle={{
        paddingVertical: 8,
        paddingLeft: left + (grid ? 10 : 0),
        paddingRight: right + (grid ? 10 : 0),
        flexGrow: 1,
      }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={header}
      ListEmptyComponent={emptyState}
      ListFooterComponent={footer}
      onEndReached={() => {
        // Po błędzie czekamy na „Spróbuj ponownie”, zamiast ponawiać przy każdym przewinięciu.
        if (!moreError) void listings.loadMore();
      }}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void listings.refresh()}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surfaceContainer}
        />
      }
    />
  );
}
