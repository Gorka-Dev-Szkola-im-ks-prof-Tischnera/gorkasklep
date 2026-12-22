import { useSyncExternalStore } from 'react';

import { getFavorites, subscribeFavorites } from '@/api/favorites';

/** Aktualny stan polubienia; `fallback` to `is_favorite` z odpowiedzi serwera. */
export function useIsFavorite(id: string, fallback: boolean): boolean {
  return useSyncExternalStore(subscribeFavorites, () => getFavorites().get(id)) ?? fallback;
}

/** Mapa id → czy polubione (zmienione lub pobrane w tej sesji). */
export function useFavorites(): ReadonlyMap<string, boolean> {
  return useSyncExternalStore(subscribeFavorites, getFavorites);
}
