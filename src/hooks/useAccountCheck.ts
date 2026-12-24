import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { type AccountBlock, parseAccountBlock, setAccountBlock } from '@/api/accountBlock';
import { getAuthStatus, getErrorMessage, getSessionVersion } from '@/api/client';
import { fetchCurrentUser } from '@/api/user';

// Szybkie przełączanie zakładek nie powinno zasypywać serwera zapytaniami.
const MIN_INTERVAL_MS = 3_000;

/**
 * Wynik sprawdzenia: `ok` (200, blokada zdjęta), `blocked` (403 z kodem blokującym),
 * `error` (sieć, 401 itp.: stan blokady bez zmian) albo `skipped` (limit częstotliwości, wylogowany albo
 * w tym czasie zalogował się ktoś inny).
 */
export type AccountCheckResult =
  | { status: 'ok' }
  | { status: 'blocked'; block: AccountBlock }
  | { status: 'error' }
  | { status: 'skipped' };

let inProgress: { version: number; result: Promise<AccountCheckResult> } | undefined;
let lastCheckAt = 0;

async function doCheck(version: number): Promise<AccountCheckResult> {
  try {
    await fetchCurrentUser();
    if (version !== getSessionVersion()) return { status: 'skipped' };
    // Konto jest w porządku (np. profil został uzupełniony): zdejmujemy blokadę.
    setAccountBlock(null);
    return { status: 'ok' };
  } catch (error) {
    if (version !== getSessionVersion()) return { status: 'skipped' };
    // 403 z kodem blokującym ustawia już interceptor w client.ts; 401 obsługuje odświeżanie sesji.
    const block = parseAccountBlock(error);
    if (block) return { status: 'blocked', block };
    // Sam komunikat: cały błąd axiosa ma w środku nagłówek z tokenem.
    console.log('Sprawdzenie konta nie powiodło się:', getErrorMessage(error, 'błąd'));
    return { status: 'error' };
  }
}

/**
 * Odpytuje /api/user/me, żeby wykryć 403 z kodem blokującym (np. ACCOUNT_NOT_CREATED).
 * Równoległe wywołania dzielą jedno zapytanie; `force` pomija limit częstotliwości.
 */
export function checkAccount({ force = false } = {}): Promise<AccountCheckResult> {
  if (getAuthStatus() !== 'signedIn') return Promise.resolve({ status: 'skipped' });
  // Trwające sprawdzenie poprzedniej osoby nic nie mówi o tej, która właśnie się zalogowała.
  const version = getSessionVersion();
  if (inProgress?.version === version) return inProgress.result;
  if (!force && Date.now() - lastCheckAt < MIN_INTERVAL_MS) return Promise.resolve({ status: 'skipped' });

  lastCheckAt = Date.now();
  const result = doCheck(version).finally(() => {
    if (inProgress?.version === version) inProgress = undefined;
  });
  inProgress = { version, result };
  return result;
}

/**
 * Dla zakładek bez własnego API: sprawdza konto przy każdym wejściu na ekran.
 * Zakładka „Strona główna” jest otwierana zaraz po zalogowaniu, więc to pokrywa też ten moment.
 * Ekrany z własnym API (np. Urządzenia) nie muszą tego używać: ich 403 łapie interceptor.
 */
export function useAccountCheckOnFocus() {
  useFocusEffect(
    useCallback(() => {
      void checkAccount();
    }, []),
  );
}
