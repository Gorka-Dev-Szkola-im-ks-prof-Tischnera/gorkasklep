import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { SearchBarCommands } from 'react-native-screens';

import { CenteredMessage } from '@/components/CenteredMessage';
import { CategoryChips } from '@/components/listing/CategoryChips';
import { ListingList } from '@/components/listing/ListingList';
import { usePagedListings } from '@/hooks/usePagedListings';
import { clearSearchFilters, countActiveFilters, useSearchCriteria } from '@/hooks/useSearchCriteria';
import { useT } from '@/i18n';

const SEARCH_DELAY_MS = 350;
const QUERY_MAX = 100;
const BOX = require('../../../../assets/art/box.webp') as number;

/** Wyniki wyszukiwania; pole tekstowe jest systemowe (na iOS 26+ przy pasku zakładek). */
export default function SearchScreen() {
  const t = useT();
  const criteria = useSearchCriteria();
  const activeFilters = countActiveFilters(criteria);
  const searchBar = useRef<SearchBarCommands>(null);
  // Tekst, dla którego pokazujemy wyniki; podąża za polem z opóźnieniem.
  const [query, setQuery] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const listings = usePagedListings({ ...criteria, q: query });

  const searchNow = (text: string) => {
    clearTimeout(timer.current);
    // Systemowe pole nie ma limitu znaków, a backend go wymaga.
    setQuery(text.trim().slice(0, QUERY_MAX));
  };
  const onTextChange = (text: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => searchNow(text), SEARCH_DELAY_MS);
  };
  const clearText = () => {
    searchBar.current?.clearText();
    searchNow('');
  };

  const clearFilters = { label: t('search.clearFilters'), onPress: clearSearchFilters };
  const clearQuery = { label: t('search.clearSearch'), onPress: clearText };
  let empty = <CenteredMessage art={BOX} message={t('listing.none')} />;
  if (activeFilters > 0) {
    empty = (
      <CenteredMessage
        art={BOX}
        message={t('search.noMatch')}
        action={clearFilters}
        secondaryAction={query ? clearQuery : undefined}
      />
    );
  } else if (query) {
    empty = <CenteredMessage art={BOX} message={t('search.noResults', { query })} action={clearQuery} />;
  }

  return (
    <>
      <Stack.SearchBar
        ref={searchBar}
        placeholder={t('search.find')}
        autoCapitalize="none"
        hideWhenScrolling={false}
        onChangeText={(event) => onTextChange(event.nativeEvent.text)}
        onSearchButtonPress={(event) => searchNow(event.nativeEvent.text)}
        onCancelButtonPress={() => searchNow('')}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={activeFilters > 0 ? 'line.3.horizontal.decrease.circle.fill' : 'line.3.horizontal.decrease'}
          accessibilityLabel={activeFilters > 0 ? t('nav.filtersCount', { count: activeFilters }) : t('nav.filters')}
          onPress={() => router.push('/search/filters')}
        />
      </Stack.Toolbar>
      <ListingList
        grid
        header={<CategoryChips />}
        listings={listings}
        empty={empty}
        errorAction={activeFilters > 0 ? clearFilters : undefined}
      />
    </>
  );
}
