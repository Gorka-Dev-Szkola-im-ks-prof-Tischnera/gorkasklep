import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { getFavorites, getFavoritesVersion, hasFavoritesAddedSince, waitForFavorites } from '@/api/favorites';
import {
  fetchListings,
  getSearchErrorMessage,
  LISTINGS_PAGE_SIZE,
  type ListingSearchParams,
  type ListingSummary,
} from '@/api/listings';
import { translate } from '@/i18n';

type State = {
  /** Kryteria, których dotyczy ten stan; inne niż bieżące = trwa ładowanie pierwszej strony. */
  key: string | null;
  items: ListingSummary[];
  nextOffset: number | null;
  /** Błąd pierwszej strony. */
  error: string | null;
};

const EMPTY: State = { key: null, items: [], nextOffset: null, error: null };

/** Dokleja stronę bez powtórzeń: nowe ogłoszenia i usunięcia przesuwają offsety między stronami. */
function appendUnique(items: ListingSummary[], page: ListingSummary[]): ListingSummary[] {
  const seen = new Set(items.map((item) => item.id));
  return [...items, ...page.filter((item) => !seen.has(item.id) && seen.add(item.id))];
}

/**
 * Lista ogłoszeń z GET /api/listing: pierwsza strona, doładowywanie i odświeżanie.
 * Zmiana kryteriów anuluje trwające zapytanie i zaczyna listę od offset=0.
 */
export function usePagedListings(params: ListingSearchParams) {
  const key = JSON.stringify(params);
  const onlyFavorites = params.favorites === true;
  const [state, setState] = useState<State>(EMPTY);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  // Jedyne trwające zapytanie. Służy też jako blokada przed podwójnym doładowaniem.
  const request = useRef<{ controller: AbortController; silent: boolean } | null>(null);
  const loadedAtVersion = useRef(0);

  const current = state.key === key ? state : EMPTY;
  const loading = state.key !== key;

  /**
   * Zwraca komunikat błędu albo undefined. `silent`: odświeżenie w tle po powrocie na ekran.
   * Stan zmieniamy dopiero w callbackach odpowiedzi.
   */
  const loadFirstPage = useCallback(
    ({ silent = false } = {}): Promise<string | undefined> => {
      request.current?.controller.abort();
      const controller = new AbortController();
      const { signal } = controller;
      request.current = { controller, silent };
      let version = 0;

      return (onlyFavorites ? waitForFavorites() : Promise.resolve())
        .then(() => {
          version = getFavoritesVersion();
          return fetchListings(JSON.parse(key) as ListingSearchParams, 0, signal);
        })
        .then((page) => {
          if (signal.aborted) return undefined;
          loadedAtVersion.current = version;
          setState({ key, items: appendUnique([], page.items), nextOffset: page.next_offset, error: null });
          setMoreError(null);
          return undefined;
        })
        .catch((err: unknown) => {
          if (signal.aborted) return undefined;
          const error = getSearchErrorMessage(err, translate('listing.listFailed'));
          setState((prev) => {
            // Wczytana już lista zostaje na ekranie; błąd pokazujemy tylko zamiast pustej.
            if (prev.key === key && prev.items.length > 0) return prev;
            return { key, items: [], nextOffset: null, error };
          });
          return error;
        })
        .finally(() => {
          if (request.current?.controller !== controller) return;
          request.current = null;
          setRefreshing(false);
          setLoadingMore(false);
        });
    },
    [key, onlyFavorites],
  );

  useEffect(() => {
    void loadFirstPage();
    return () => {
      request.current?.controller.abort();
      request.current = null;
    };
  }, [loadFirstPage]);

  // Po powrocie na ekran odświeżamy w tle. Dłuższej listy nie skracamy do pierwszej strony, żeby nie
  // zgubić miejsca przewinięcia, chyba że polubiono coś nowego i lista „Polubione” jest niepełna.
  const refreshOnFocus = () => {
    if (loading || request.current) return;
    const incomplete = onlyFavorites && hasFavoritesAddedSince(loadedAtVersion.current);
    if (incomplete || current.items.length <= LISTINGS_PAGE_SIZE) void loadFirstPage({ silent: true });
  };
  const latestRefreshOnFocus = useRef(refreshOnFocus);
  useEffect(() => {
    latestRefreshOnFocus.current = refreshOnFocus;
  });
  useFocusEffect(useCallback(() => latestRefreshOnFocus.current(), []));

  const refresh = async () => {
    setRefreshing(true);
    const hadItems = current.items.length > 0;
    const error = await loadFirstPage();
    if (error && hadItems) Toast.show({ type: 'error', text1: translate('listing.listFailed'), text2: error });
  };

  /** Ponowna próba po błędzie pierwszej strony (z pełnym stanem ładowania). */
  const retry = () => {
    setState(EMPTY);
    void loadFirstPage();
  };

  const loadMore = async () => {
    if (loading || current.nextOffset === null) return;
    // Odświeżanie w tle ustępuje: pominięte onEndReached nie przyszłoby drugi raz.
    if (request.current && !request.current.silent) return;
    request.current?.controller.abort();
    const controller = new AbortController();
    request.current = { controller, silent: false };
    setLoadingMore(true);
    setMoreError(null);

    let { items } = current;
    let offset: number | null = current.nextOffset;
    try {
      if (onlyFavorites) {
        // Usunięte polubienia zniknęły też z listy na serwerze, więc kolejne pozycje się cofnęły.
        await waitForFavorites();
        if (controller.signal.aborted) return;
        const favorites = getFavorites();
        const kept = items.filter((item) => favorites.get(item.id) ?? item.is_favorite);
        offset = Math.max(0, offset - (items.length - kept.length));
        items = kept;
        setState({ key, items, nextOffset: offset, error: null });
      }
      // Strona z samymi powtórzeniami nie wydłuża listy (i nie wywoła onEndReached), więc idziemy dalej.
      const before = items.length;
      while (offset !== null && items.length === before) {
        const page = await fetchListings(JSON.parse(key) as ListingSearchParams, offset, controller.signal);
        if (controller.signal.aborted) return;
        items = appendUnique(items, page.items);
        offset = page.next_offset;
        setState({ key, items, nextOffset: offset, error: null });
      }
    } catch (err) {
      if (!controller.signal.aborted) setMoreError(getSearchErrorMessage(err, translate('listing.listFailed')));
    } finally {
      if (request.current?.controller === controller) {
        request.current = null;
        setLoadingMore(false);
      }
    }
  };

  return {
    /** Zmienia się razem z kryteriami. */
    key,
    items: current.items,
    hasMore: current.nextOffset !== null,
    error: current.error,
    loading,
    refreshing,
    loadingMore,
    moreError,
    refresh,
    retry,
    loadMore,
  };
}

export type PagedListings = ReturnType<typeof usePagedListings>;
