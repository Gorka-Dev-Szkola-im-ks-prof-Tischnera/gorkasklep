import { useSyncExternalStore } from 'react';

import { getAuthStatus, subscribeAuth } from '@/api/client';
import type { ListingSearchParams } from '@/api/listings';

// Kryteria z panelu filtrów, wspólne dla wyników (search/index) i panelu (search/filters).
// Tekst wyszukiwania trzyma sam ekran wyników.
export type SearchCriteria = Pick<ListingSearchParams, 'categoryId' | 'priceMin' | 'priceMax' | 'filters' | 'sort'>;

export const EMPTY_CRITERIA: SearchCriteria = {};

let criteria = EMPTY_CRITERIA;
const listeners = new Set<() => void>();

function getCriteria() {
  return criteria;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSearchCriteria(next: SearchCriteria) {
  criteria = next;
  listeners.forEach((listener) => listener());
}

/** Usuwa filtry, ale zostawia sortowanie (nie wpływa na liczbę wyników). */
export function clearSearchFilters() {
  setSearchCriteria({ sort: criteria.sort });
}

// Następny użytkownik na tym telefonie zaczyna od czystego wyszukiwania.
subscribeAuth(() => {
  if (getAuthStatus() !== 'signedIn') setSearchCriteria(EMPTY_CRITERIA);
});

export function useSearchCriteria(): SearchCriteria {
  return useSyncExternalStore(subscribe, getCriteria);
}

/** Liczba na przycisku „Filtry”: kategoria, cena i każdy filtr kategorii liczą się po razie. */
export function countActiveFilters({ categoryId, priceMin, priceMax, filters }: SearchCriteria): number {
  return (categoryId !== undefined ? 1 : 0) + (priceMin || priceMax ? 1 : 0) + Object.keys(filters ?? {}).length;
}
