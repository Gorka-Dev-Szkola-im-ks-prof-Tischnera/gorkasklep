import Toast from 'react-native-toast-message';

import { translate } from '@/i18n';
import { getErrorDetail, parseAccountBlock } from './accountBlock';
import { api, getAuthStatus, getErrorMessage, subscribeAuth } from './client';

// ---- Polubione ogłoszenia (wspólny stan dla list, szczegółów i „Polubionych”) ----
//
// `values` to stan pokazywany w UI (zmieniany od razu po dotknięciu), `tasks` to trwające zapisy.
// Hooki: src/hooks/useFavorites.ts.

type Task = {
  /** Ostatni wybór użytkownika. */
  desired: boolean;
  /** Ostatni stan potwierdzony przez serwer; do niego wracamy przy błędzie. */
  confirmed: boolean;
  done: Promise<void>;
};

let values: ReadonlyMap<string, boolean> = new Map();
const tasks = new Map<string, Task>();
// Rośnie przy każdej lokalnej zmianie. Odpowiedź serwera na zapytanie wysłane przed zmianą
// ogłoszenia nie może jej nadpisać.
let version = 0;
const changedAt = new Map<string, number>();
let lastAddedAt = 0;
const listeners = new Set<() => void>();

/** Niezmienna mapa id → czy polubione; brak wpisu = obowiązuje `is_favorite` z odpowiedzi. */
export function getFavorites(): ReadonlyMap<string, boolean> {
  return values;
}

export function subscribeFavorites(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFavoritesVersion(): number {
  return version;
}

/** Czy po podanej wersji coś polubiono (lista „Polubione” jest wtedy niekompletna). */
export function hasFavoritesAddedSince(since: number): boolean {
  return lastAddedAt > since;
}

/** Czeka na zakończenie trwających zapisów, żeby pobrana lista je uwzględniała. */
export async function waitForFavorites(): Promise<void> {
  while (tasks.size > 0) await Promise.all([...tasks.values()].map((task) => task.done));
}

function setValues(next: ReadonlyMap<string, boolean>) {
  values = next;
  listeners.forEach((listener) => listener());
}

function markChanged(id: string) {
  version += 1;
  changedAt.set(id, version);
}

subscribeAuth(() => {
  if (getAuthStatus() === 'signedIn') return;
  tasks.clear();
  changedAt.clear();
  setValues(new Map());
});

/** Przyjmuje `is_favorite` z odpowiedzi na zapytanie wysłane przy wersji `requestVersion`. */
export function syncFavorites(items: { id: string; is_favorite: boolean }[], requestVersion: number) {
  const fresh = items.filter(
    (item) =>
      !tasks.has(item.id) &&
      (changedAt.get(item.id) ?? 0) <= requestVersion &&
      values.get(item.id) !== item.is_favorite,
  );
  if (fresh.length === 0) return;
  const next = new Map(values);
  for (const item of fresh) next.set(item.id, item.is_favorite);
  setValues(next);
}

function sendFavorite(id: string, favorite: boolean) {
  const path = `/api/listing/${encodeURIComponent(id)}/favorite`;
  // 204 bez treści: odpowiedzi nie czytamy.
  return favorite ? api.put(path) : api.delete(path);
}

function showError(error: unknown, target: boolean) {
  // Blokada konta ma własny ekran (interceptor w client.ts).
  if (parseAccountBlock(error)) return;
  const text1 = target ? translate('favorites.addFailed') : translate('favorites.removeFailed');
  const text2 =
    getErrorDetail(error)?.code === 'LISTING_NOT_FOUND'
      ? translate('listing.gone')
      : getErrorMessage(error, translate('common.retry'));
  Toast.show({ type: 'error', text1, text2 });
}

/**
 * Wysyła zapisy jednego ogłoszenia po kolei, aż serwer dogoni ostatni wybór użytkownika.
 * Dzięki temu szybkie dotknięcia nie wyprzedzają się w sieci.
 */
async function run(id: string, task: Task) {
  for (;;) {
    const target = task.desired;
    try {
      await sendFavorite(id, target);
      task.confirmed = target;
    } catch (error) {
      // Wylogowanie w trakcie: stan jest już wyczyszczony.
      if (tasks.get(id) !== task) return;
      // Użytkownik zdążył zmienić zdanie. Po błędzie (np. timeout) nie wiadomo, co zapisał serwer,
      // więc nowszy wybór wysyłamy zawsze.
      if (task.desired !== target) continue;
      tasks.delete(id);
      markChanged(id);
      setValues(new Map(values).set(id, task.confirmed));
      showError(error, target);
      return;
    }
    if (tasks.get(id) !== task) return;
    if (task.desired === task.confirmed) {
      tasks.delete(id);
      markChanged(id);
      return;
    }
  }
}

/** Zmienia polubienie od razu w UI i zapisuje je w tle; przy błędzie cofa i pokazuje komunikat. */
export function setFavorite(id: string, favorite: boolean) {
  const task = tasks.get(id);
  markChanged(id);
  if (favorite) lastAddedAt = version;
  setValues(new Map(values).set(id, favorite));

  if (task) {
    task.desired = favorite;
    return;
  }
  const created: Task = { desired: favorite, confirmed: !favorite, done: Promise.resolve() };
  tasks.set(id, created);
  created.done = run(id, created);
}
