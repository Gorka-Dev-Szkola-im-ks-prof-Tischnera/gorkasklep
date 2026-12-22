import { Host, Text, TextButton } from '@expo/ui/jetpack-compose';
import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text as NativeText, View } from 'react-native';

import type { ListingSummary } from '@/api/listings';
import { CenteredMessage } from '@/components/CenteredMessage';
import type { PagedListings } from '@/hooks/usePagedListings';
import { useAppTheme } from '@/theme';
import { ListingCard } from './ListingCard';
import { ListingTile } from './ListingTile';

type Props = {
  listings: PagedListings;
  /** Pozycje do pokazania, jeśli ekran dodatkowo je odsiewa. */
  items?: ListingSummary[];
  /** Dwie kolumny pionowych kafelków zamiast poziomych kart. */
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
  const { scheme, colors } = useAppTheme();
  const { loading, error, hasMore, loadingMore, moreError, refreshing } = listings;
  const spinner = (
    <View style={{ padding: 24 }}>
      <ActivityIndicator color={colors.primary} accessibilityLabel="Ładowanie ogłoszeń" />
    </View>
  );

  let emptyState = empty;
  if (error) {
    emptyState = (
      <CenteredMessage
        isError
        message={error}
        action={{ label: 'Spróbuj ponownie', onPress: listings.retry }}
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
        <NativeText style={{ color: colors.error, textAlign: 'center' }}>{moreError}</NativeText>
        <Host matchContents colorScheme={scheme}>
          <TextButton onClick={() => void listings.loadMore()}>
            <Text>Spróbuj ponownie</Text>
          </TextButton>
        </Host>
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
      data={items}
      keyExtractor={(item) => item.id}
      numColumns={grid ? 2 : 1}
      renderItem={({ item }) =>
        grid ? (
          // Stała połowa szerokości: nieparzyste ostatnie ogłoszenie nie rozciąga się na cały wiersz.
          <View style={{ width: '50%', paddingHorizontal: 6, paddingBottom: 16 }}>
            <ListingTile listing={item} />
          </View>
        ) : (
          <ListingCard listing={item} />
        )
      }
      contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: grid ? 10 : 0, flexGrow: 1 }}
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
